import { createHash } from "node:crypto";
import { dbDateToLocalDate, instantToLocalDate, isValidLocalDate, localDateToDbDate } from "@/domain/dates";
import { MEETING_TYPE, taskPortalStatus, TASK_PORTAL_STATUS } from "@/domain/meetings";
import { assertCan, ForbiddenError, NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { tplCommitmentChanged, tplCommitments } from "../notify-templates";
import { APP_TIMEZONE } from "../config";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { notifyClient } from "./notify";
import { assertPortalClient, type PortalSession } from "./portal-auth";
import { createTask } from "./tasks";

/**
 * Atas e acordos. A ata é interna e nunca chega ao portal. Só o que a equipe marca e publica aparece lá:
 * acordos compartilhados e tarefas do cliente ligadas a eles. Tarefas são as tarefas comuns da Central.
 */

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

async function log(minuteId: string, organizationId: string, kind: string, authorName: string | null, summary: string, detail?: string | null) {
  await prisma.clientMinuteEvent.create({ data: { minuteId, organizationId, kind, authorName, summary, detail: detail ?? null } });
}

async function ownMinute(actor: Actor, id: string) {
  const m = await prisma.clientMinute.findFirst({ where: { id, organizationId: actor.organizationId }, include: { client: { select: { tradeName: true } } } });
  if (!m) throw new NotFoundError("Ata não encontrada.");
  await assertClientAccess(actor, m.clientId);
  return m;
}

export async function createMinute(actor: Actor, clientId: string, raw: Record<string, unknown>) {
  await assertClientAccess(actor, clientId);
  let title = clean(raw.title, 200), date = clean(raw.date, 10), startTime = clean(raw.startTime, 5) || null, meetingType = clean(raw.meetingType, 20) || "";
  const participants = clean(raw.participants, 500) || null;
  const meetingId = clean(raw.meetingId, 40) || null;
  if (meetingId) {
    const mt = await prisma.clientMeeting.findFirst({ where: { id: meetingId, clientId, organizationId: actor.organizationId }, include: { minute: { select: { id: true } } } });
    if (!mt) throw new ValidationError("Reunião não encontrada para este cliente.");
    if (mt.minute) throw new ValidationError("Esta reunião já tem uma ata.");
    title ||= mt.title; date ||= dbDateToLocalDate(mt.date); startTime ||= mt.startTime; meetingType ||= mt.meetingType;
  }
  meetingType ||= "OUTRA";
  if (title.length < 3) throw new ValidationError("Informe o assunto da reunião.");
  if (!isValidLocalDate(date)) throw new ValidationError("Informe a data da reunião.");
  if (!(meetingType in MEETING_TYPE)) throw new ValidationError("Tipo de reunião inválido.");
  const row = await prisma.clientMinute.create({ data: { organizationId: actor.organizationId, clientId, meetingId, title, date: localDateToDbDate(date), startTime, meetingType, participants, internalNotes: clean(raw.internalNotes, 60000), recordedById: actor.userId } });
  await log(row.id, actor.organizationId, "CRIADA", actor.name, "Ata criada.");
  return row;
}

/** Edita a ata. Guarda a versão anterior do registro interno e quem alterou. */
export async function updateMinute(actor: Actor, id: string, raw: Record<string, unknown>) {
  const cur = await ownMinute(actor, id);
  const title = clean(raw.title, 200) || cur.title;
  const date = clean(raw.date, 10) || dbDateToLocalDate(cur.date);
  if (!isValidLocalDate(date)) throw new ValidationError("Data inválida.");
  const meetingType = clean(raw.meetingType, 20) || cur.meetingType;
  if (!(meetingType in MEETING_TYPE)) throw new ValidationError("Tipo de reunião inválido.");
  const notes = raw.internalNotes === undefined ? cur.internalNotes : clean(raw.internalNotes, 60000);
  const participants = raw.participants === undefined ? cur.participants : clean(raw.participants, 500) || null;
  const startTime = raw.startTime === undefined ? cur.startTime : clean(raw.startTime, 5) || null;
  const changed: string[] = [];
  if (title !== cur.title) changed.push("assunto");
  if (date !== dbDateToLocalDate(cur.date)) changed.push("data");
  if (meetingType !== cur.meetingType) changed.push("tipo");
  if (participants !== cur.participants) changed.push("participantes");
  if (startTime !== cur.startTime) changed.push("horário");
  const notesChanged = notes !== cur.internalNotes;
  if (notesChanged) changed.push("registro interno");
  if (changed.length === 0) return cur;
  const row = await prisma.clientMinute.update({ where: { id }, data: { title, date: localDateToDbDate(date), meetingType, participants, startTime, internalNotes: notes } });
  await log(id, actor.organizationId, "EDITADA", actor.name, `Alterado: ${changed.join(", ")}.`, notesChanged ? cur.internalNotes : null);
  return row;
}

export async function listMinutes(actor: Actor, clientId: string, filter: { from?: string; to?: string; type?: string; state?: "ABERTAS" | "CONCLUIDAS" } = {}) {
  await assertClientAccess(actor, clientId);
  const rows = await prisma.clientMinute.findMany({
    where: { organizationId: actor.organizationId, clientId, ...(filter.type ? { meetingType: filter.type } : {}), ...(filter.from || filter.to ? { date: { ...(filter.from ? { gte: localDateToDbDate(filter.from) } : {}), ...(filter.to ? { lte: localDateToDbDate(filter.to) } : {}) } } : {}) },
    orderBy: { date: "desc" }, take: 200,
    include: { agreements: { select: { id: true } }, meeting: { select: { status: true } } },
  });
  const ids = rows.map((r) => r.id);
  const tasks = ids.length ? await prisma.task.findMany({ where: { minuteId: { in: ids }, archivedAt: null }, select: { minuteId: true, status: true } }) : [];
  const by = new Map<string, { total: number; done: number; open: number }>();
  for (const t of tasks) {
    const e = by.get(t.minuteId!) ?? { total: 0, done: 0, open: 0 };
    e.total++;
    if (t.status === "CONCLUIDA" || t.status === "CANCELADA") e.done++; else e.open++;
    by.set(t.minuteId!, e);
  }
  const out = rows.map((r) => ({ id: r.id, title: r.title, date: dbDateToLocalDate(r.date), meetingType: r.meetingType, participants: r.participants, agreements: r.agreements.length, tasks: by.get(r.id) ?? { total: 0, done: 0, open: 0 } }));
  return filter.state === "ABERTAS" ? out.filter((r) => r.tasks.open > 0) : filter.state === "CONCLUIDAS" ? out.filter((r) => r.tasks.total > 0 && r.tasks.open === 0) : out;
}

/** Ata completa para a equipe: registro interno, acordos, tarefas ligadas e histórico. */
export async function getMinute(actor: Actor, id: string) {
  const m = await ownMinute(actor, id);
  const [agreements, tasks, events, recorder] = await Promise.all([
    prisma.clientAgreement.findMany({ where: { minuteId: id }, orderBy: { position: "asc" } }),
    prisma.task.findMany({ where: { minuteId: id, archivedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, status: true, dueAt: true, agreementId: true, forClient: true, portalPublishedAt: true, clientDeclaredAt: true, assignee: { select: { name: true } } } }),
    prisma.clientMinuteEvent.findMany({ where: { minuteId: id }, orderBy: { createdAt: "asc" } }),
    m.recordedById ? prisma.user.findUnique({ where: { id: m.recordedById }, select: { name: true } }) : null,
  ]);
  return { ...m, dateLocal: dbDateToLocalDate(m.date), agreements, tasks, events, recordedBy: recorder?.name ?? null };
}

// ---- Acordos -----------------------------------------------------------------

export async function addAgreement(actor: Actor, minuteId: string, raw: Record<string, unknown>) {
  const m = await ownMinute(actor, minuteId);
  const description = clean(raw.description, 1000);
  if (description.length < 3) throw new ValidationError("Descreva o que ficou acordado.");
  const agreedOn = clean(raw.agreedOn, 10) || dbDateToLocalDate(m.date);
  if (!isValidLocalDate(agreedOn)) throw new ValidationError("Data do acordo inválida.");
  const last = await prisma.clientAgreement.aggregate({ where: { minuteId }, _max: { position: true } });
  const a = await prisma.clientAgreement.create({ data: { organizationId: actor.organizationId, clientId: m.clientId, minuteId, position: (last._max.position ?? -1) + 1, description, context: clean(raw.context, 2000) || null, agreedOn: localDateToDbDate(agreedOn), shareMarked: raw.share === true || raw.share === "on" } });
  await log(minuteId, actor.organizationId, "ACORDO", actor.name, `Acordo registrado: ${description.slice(0, 80)}`);
  return a;
}

async function ownAgreement(actor: Actor, id: string) {
  const a = await prisma.clientAgreement.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!a) throw new NotFoundError("Acordo não encontrado.");
  await assertClientAccess(actor, a.clientId);
  return a;
}

export async function updateAgreement(actor: Actor, id: string, raw: Record<string, unknown>) {
  const a = await ownAgreement(actor, id);
  const description = clean(raw.description, 1000);
  if (description.length < 3) throw new ValidationError("Descreva o que ficou acordado.");
  const row = await prisma.clientAgreement.update({ where: { id }, data: { description, context: clean(raw.context, 2000) || null } });
  await log(a.minuteId, actor.organizationId, "ACORDO", actor.name, "Acordo editado.", a.description);
  return row;
}

/** Marca (ou desmarca) para compartilhar. Marcar NÃO publica: a publicação é um passo separado, depois da revisão. */
export async function markAgreementShare(actor: Actor, id: string, marked: boolean) {
  const a = await ownAgreement(actor, id);
  return prisma.clientAgreement.update({ where: { id }, data: { shareMarked: marked } });
}

export async function deleteAgreement(actor: Actor, id: string) {
  const a = await ownAgreement(actor, id);
  if (a.sharedAt) throw new ValidationError("Este acordo já foi publicado. Retire-o do portal antes de excluir.");
  if (await prisma.task.count({ where: { agreementId: id, archivedAt: null } })) throw new ValidationError("Há tarefas ligadas a este acordo. Exclua ou cancele as tarefas primeiro.");
  await prisma.clientAgreement.delete({ where: { id } });
  await log(a.minuteId, actor.organizationId, "ACORDO", actor.name, "Acordo removido.", a.description);
}

// ---- Tarefas a partir do acordo -----------------------------------------------

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Cria uma tarefa comum da Central ligada ao acordo. "ROSAN" fica interna; "CLIENTE" só aparece no portal
 * depois de publicada. Clicar duas vezes com o mesmo título não duplica (linkKey único).
 */
export async function createAgreementTask(actor: Actor, agreementId: string, raw: Record<string, unknown>) {
  const a = await ownAgreement(actor, agreementId);
  const owner = raw.owner === "CLIENTE" ? "CLIENTE" : raw.owner === "ROSAN" ? "ROSAN" : null;
  if (!owner) throw new ValidationError("Escolha se é tarefa da Rosan ou do cliente.");
  const title = clean(raw.title, 200);
  if (title.length < 3) throw new ValidationError("Informe o título da tarefa.");
  const linkKey = createHash("sha256").update(`${agreementId}|${owner}|${norm(title)}`).digest("hex").slice(0, 40);
  const existing = await prisma.task.findUnique({ where: { linkKey } });
  if (existing) return { task: existing, duplicate: true };
  const notes = clean(raw.notes, 2000);
  const description = [clean(raw.description, 4000), notes && `Observações: ${notes}`].filter(Boolean).join("\n\n") || undefined;
  const task = await createTask(actor, { clientId: a.clientId, title, description, category: "OUTRAS", priority: clean(raw.priority, 10) || "NORMAL", dueDate: clean(raw.dueDate, 10), dueTime: clean(raw.dueTime, 5) || "18:00", assigneeId: clean(raw.assigneeId, 40) || actor.userId, checklist: [] });
  try {
    const linked = await prisma.task.update({ where: { id: task.id }, data: { minuteId: a.minuteId, agreementId, forClient: owner === "CLIENTE", linkKey } });
    await log(a.minuteId, actor.organizationId, "TAREFA", actor.name, `Tarefa ${owner === "CLIENTE" ? "do cliente" : "da Rosan"} criada: ${title}`);
    return { task: linked, duplicate: false };
  } catch (e) {
    // corrida: outro clique criou antes; descarta esta e devolve a existente
    const winner = await prisma.task.findUnique({ where: { linkKey } });
    await prisma.task.update({ where: { id: task.id }, data: { archivedAt: new Date() } });
    if (winner) return { task: winner, duplicate: true };
    throw e;
  }
}

// ---- Publicação no portal ------------------------------------------------------

/** Publica o que foi marcado: acordos marcados e as tarefas do cliente ligadas a eles. Um aviso por publicação. */
export async function publishCommitments(actor: Actor, minuteId: string, opts: { baseUrl: string }) {
  assertCan(actor, "tasks.plan");
  const m = await ownMinute(actor, minuteId);
  const now = new Date();
  const agreements = await prisma.clientAgreement.findMany({ where: { minuteId, shareMarked: true } });
  if (agreements.length === 0) throw new ValidationError("Marque ao menos um acordo para compartilhar.");
  const newAgreements = agreements.filter((a) => !a.sharedAt);
  const tasks = await prisma.task.findMany({ where: { agreementId: { in: agreements.map((a) => a.id) }, forClient: true, portalPublishedAt: null, archivedAt: null, status: { not: "CANCELADA" } } });
  if (newAgreements.length === 0 && tasks.length === 0) throw new ValidationError("Nada novo para publicar.");
  await prisma.$transaction([
    prisma.clientAgreement.updateMany({ where: { id: { in: newAgreements.map((a) => a.id) } }, data: { sharedAt: now } }),
    prisma.task.updateMany({ where: { id: { in: tasks.map((t) => t.id) } }, data: { portalPublishedAt: now } }),
  ]);
  await log(minuteId, actor.organizationId, "PUBLICADA", actor.name, `Publicado no portal: ${newAgreements.length} acordo(s) e ${tasks.length} tarefa(s) do cliente.`);
  const n = await notifyClient({ organizationId: m.organizationId, clientId: m.clientId, kind: "COMMITMENTS_PUBLISHED", dedupeBase: `commit:${minuteId}:${now.getTime()}`, render: (u) => tplCommitments(u.name, m.client.tradeName, `${opts.baseUrl}/compromissos`) });
  return { agreements: newAgreements.length, tasks: tasks.length, recipients: n.recipients };
}

/** Retira do portal (some do cliente; a ata e as tarefas internas ficam). */
export async function unpublishAgreement(actor: Actor, agreementId: string) {
  assertCan(actor, "tasks.plan");
  const a = await ownAgreement(actor, agreementId);
  await prisma.$transaction([
    prisma.clientAgreement.update({ where: { id: agreementId }, data: { sharedAt: null, shareMarked: false } }),
    prisma.task.updateMany({ where: { agreementId, forClient: true }, data: { portalPublishedAt: null } }),
  ]);
  await log(a.minuteId, actor.organizationId, "RETIRADA", actor.name, "Acordo retirado do portal.");
}

/** Aviso de alteração relevante (prazo ou cancelamento) de uma tarefa já publicada. Não faz nada para tarefas internas. */
export async function notifyCommitmentChange(actor: Actor, taskId: string, what: string, opts: { baseUrl: string }) {
  const t = await prisma.task.findFirst({ where: { id: taskId, organizationId: actor.organizationId, forClient: true, portalPublishedAt: { not: null } }, include: { client: { select: { tradeName: true } } } });
  if (!t || !t.clientId) return { notified: false };
  await notifyClient({ organizationId: t.organizationId, clientId: t.clientId, kind: "COMMITMENT_CHANGED", dedupeBase: `commit-change:${t.id}:${what}:${t.updatedAt.getTime()}`, render: (u) => tplCommitmentChanged(u.name, t.client?.tradeName ?? "", t.title, what, `${opts.baseUrl}/compromissos`) });
  return { notified: true };
}

// ---- Portal ---------------------------------------------------------------------

/** Combinados e compromissos do cliente. Lê apenas acordos publicados e tarefas do cliente publicadas. */
export async function portalCommitments(session: PortalSession, clientId: string, now = new Date()) {
  assertPortalClient(session, clientId);
  const agreements = await prisma.clientAgreement.findMany({ where: { organizationId: session.user.organizationId, clientId, sharedAt: { not: null } }, orderBy: [{ agreedOn: "desc" }, { position: "asc" }], select: { id: true, minuteId: true, description: true, agreedOn: true } });
  if (agreements.length === 0) return { groups: [], pending: 0, soon: 0 };
  const [minutes, tasks] = await Promise.all([
    prisma.clientMinute.findMany({ where: { id: { in: [...new Set(agreements.map((a) => a.minuteId))] } }, select: { id: true, title: true, date: true } }),
    prisma.task.findMany({ where: { agreementId: { in: agreements.map((a) => a.id) }, forClient: true, portalPublishedAt: { not: null }, archivedAt: null, clientId }, select: { id: true, agreementId: true, title: true, description: true, status: true, dueAt: true, clientDeclaredAt: true } }),
  ]);
  const today = instantToLocalDate(now, APP_TIMEZONE);
  let pending = 0, soon = 0;
  const taskView = (t: (typeof tasks)[number]) => {
    const st = taskPortalStatus(t.status, t.dueAt, now);
    const due = instantToLocalDate(t.dueAt, APP_TIMEZONE);
    const open = st !== "CONCLUIDA" && st !== "CANCELADA";
    if (open) pending++;
    const isSoon = open && st !== "ATRASADA" && (new Date(`${due}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86400000 <= 3;
    if (isSoon) soon++;
    return { id: t.id, title: t.title, description: t.description, dueOn: due, status: st, statusLabel: TASK_PORTAL_STATUS[st], soon: isSoon, declared: !!t.clientDeclaredAt };
  };
  const groups = minutes.sort((a, b) => b.date.getTime() - a.date.getTime()).map((m) => ({
    minuteId: m.id, title: m.title, date: dbDateToLocalDate(m.date),
    agreements: agreements.filter((a) => a.minuteId === m.id).map((a) => ({ id: a.id, description: a.description })),
    actions: tasks.filter((t) => agreements.some((a) => a.id === t.agreementId && a.minuteId === m.id)).map(taskView),
  }));
  return { groups, pending, soon };
}

/** O cliente informa que cumpriu. Não conclui a tarefa: a Rosan confere e fecha. */
export async function declareCommitmentDone(session: PortalSession, clientId: string, taskId: string) {
  assertPortalClient(session, clientId);
  const t = await prisma.task.findFirst({ where: { id: taskId, clientId, organizationId: session.user.organizationId, forClient: true, portalPublishedAt: { not: null }, archivedAt: null } });
  if (!t) throw new ForbiddenError("Compromisso não encontrado.");
  if (t.status === "CONCLUIDA" || t.status === "CANCELADA") throw new ValidationError("Este compromisso já foi encerrado.");
  if (t.clientDeclaredAt) throw new ValidationError("Você já informou a conclusão. A Rosan vai conferir.");
  await prisma.$transaction([
    prisma.task.update({ where: { id: taskId }, data: { clientDeclaredAt: new Date(), clientDeclaredBy: session.user.name } }),
    prisma.auditEvent.create({ data: { organizationId: t.organizationId, actorId: null, entityType: "Task", entityId: taskId, taskId, clientId, action: "task.client_declared", summary: `${session.user.name} informou pelo portal que cumpriu o compromisso.` } }),
  ]);
}
