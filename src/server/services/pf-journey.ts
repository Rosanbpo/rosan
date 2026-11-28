import type { Prisma } from "@prisma/client";
import {
  dbDateToLocalDate,
  instantToLocalDate,
  isValidLocalDate,
  localDateToDbDate,
} from "@/domain/dates";
import { ValidationError, assertCan, type Actor } from "@/domain/permissions";
import {
  PF_ACTION_STATUSES,
  PF_CONTINUITY,
  PF_CONTINUITY_LABEL,
  PF_CORE_MEETINGS,
  PF_MEETING_KINDS,
  PF_MEETING_KIND_LABEL,
  PF_MEETING_STATUSES,
  PF_STAGES,
  PF_STAGE_STATUSES,
  PF_STATUSES,
  PF_STATUS_LABEL,
  itemKey,
  pfAlerts,
  pfDeadlines,
  pfProgress,
  stageStatusFromItems,
  statusForContinuity,
  type PfActionStatus,
  type PfContinuity,
  type PfMeetingKind,
  type PfMeetingStatus,
  type PfStageStatus,
  type PfStatus,
} from "@/domain/pf-journey";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { mailConfigured } from "../mail";
import { sendRosanLifeInviteEmail } from "../portal-mail";
import { recordAudit } from "./audit";

const iso = (d: Date | null) => (d ? dbDateToLocalDate(d) : null);

const today = () => instantToLocalDate(new Date());
const d = (v: string | null) => (v ? localDateToDbDate(v) : null);
const text = (v: unknown, max = 4000) =>
  typeof v === "string" ? v.trim().slice(0, max) || null : null;

export async function ensurePfJourney(actor: Actor, clientId: string) {
  const j = await prisma.pfJourney.upsert({
    where: { clientId },
    create: { clientId, organizationId: actor.organizationId },
    update: {},
  });
  const have = await prisma.pfStage.findMany({
    where: { journeyId: j.id },
    select: { stage: true },
  });
  const missing = PF_STAGES.filter((st) => !have.some((h) => h.stage === st.n));
  if (missing.length) {
    await prisma.pfStage.createMany({
      data: missing.map((st) => ({
        journeyId: j.id,
        stage: st.n,
        status: stageStatusFromItems(st.n, j.doneItems),
      })),
      skipDuplicates: true,
    });
  }
  return j;
}

const KIND_ORDER = Object.fromEntries(
  PF_MEETING_KINDS.map((k, i) => [k, i]),
) as Record<PfMeetingKind, number>;

export async function getPfJourney(actor: Actor, clientId: string) {
  await assertClientAccess(actor, clientId);
  const client = await prisma.client.findUniqueOrThrow({
    where: { id: clientId },
    select: { serviceLines: true },
  });
  if (!client.serviceLines.includes("CONSULTORIA_PF")) return null;
  const j = await ensurePfJourney(actor, clientId);
  const [history, stageRows, meetingRows, profile, actionRows] =
    await Promise.all([
      prisma.pfJourneyEvent.findMany({
        where: { journeyId: j.id },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.pfStage.findMany({
        where: { journeyId: j.id },
        orderBy: { stage: "asc" },
      }),
      prisma.pfMeeting.findMany({ where: { journeyId: j.id } }),
      prisma.pfProfile.findUnique({ where: { journeyId: j.id } }),
      prisma.pfAction.findMany({
        where: { journeyId: j.id },
        orderBy: [
          { dueOn: { sort: "asc", nulls: "last" } },
          { createdAt: "asc" },
        ],
      }),
    ]);
  const doneSet = new Set(j.doneItems);
  const stages = PF_STAGES.map((def) => {
    const r = stageRows.find((x) => x.stage === def.n);
    return {
      stage: def.n,
      name: def.name,
      status: (r?.status ?? "NAO_INICIADA") as PfStageStatus,
      startedAt: iso(r?.startedAt ?? null),
      completedAt: iso(r?.completedAt ?? null),
      pending: r?.pending ?? null,
      notes: r?.notes ?? null,
      responsible: r?.responsible ?? null,
      doneCount: def.items.filter((_, i) => doneSet.has(itemKey(def.n, i)))
        .length,
      total: def.items.length,
    };
  });
  const meetings = meetingRows
    .map((m) => ({
      id: m.id,
      kind: m.kind as PfMeetingKind,
      status: m.status as PfMeetingStatus,
      plannedOn: iso(m.plannedOn),
      plannedTime: m.plannedTime,
      doneOn: iso(m.doneOn),
      link: m.link,
      agenda: m.agenda,
      notes: m.notes,
      decisions: m.decisions,
      guidance: m.guidance,
      nextSteps: m.nextSteps,
    }))
    .sort(
      (a, b) =>
        KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
        (a.plannedOn ?? "9999").localeCompare(b.plannedOn ?? "9999"),
    );
  const actions = actionRows.map((a) => ({
    id: a.id,
    description: a.description,
    responsible: a.responsible,
    dueOn: iso(a.dueOn),
    status: a.status as PfActionStatus,
    notes: a.notes,
    doneOn: iso(a.doneOn),
  }));
  const view = {
    id: j.id,
    status: j.status as PfStatus,
    startDate: iso(j.startDate),
    appBonusStart: iso(j.appBonusStart),
    continuity: j.continuity as PfContinuity | null,
    paidAt: iso(j.paidAt),
    appInvitedAt: j.appInvitedAt,
    notes: j.notes,
    doneItems: j.doneItems,
  };
  const dl = pfDeadlines(view);
  const t = today();
  const next =
    meetings
      .filter((m) => m.status === "PREVISTA" && m.plannedOn && m.plannedOn >= t)
      .sort((a, b) => a.plannedOn!.localeCompare(b.plannedOn!))[0] ?? null;
  return {
    ...view,
    ...dl,
    history,
    stages,
    meetings,
    actions,
    nextMeeting: next,
    profile: profile
      ? {
          profession: profile.profession,
          city: profile.city,
          relevantInfo: profile.relevantInfo,
          incomeSources: profile.incomeSources,
          goals: profile.goals,
          difficulties: profile.difficulties,
          internalNotes: profile.internalNotes,
        }
      : null,
    progress: pfProgress(stages),
    alerts: pfAlerts({
      today: t,
      status: view.status,
      endDate: dl.endDate,
      meetings,
      stages,
      actions,
    }),
  };
}

async function log(
  tx: Prisma.TransactionClient,
  actor: Actor,
  journeyId: string,
  clientId: string,
  summary: string,
) {
  await tx.pfJourneyEvent.create({
    data: { journeyId, actorId: actor.userId, summary },
  });
  await recordAudit(tx, {
    organizationId: actor.organizationId,
    actorId: actor.userId,
    entityType: "Client",
    entityId: clientId,
    clientId,
    action: "pf.updated",
    summary: `Consultoria PF: ${summary}`,
  });
}

async function load(actor: Actor, clientId: string) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  const client = await prisma.client.findUniqueOrThrow({
    where: { id: clientId },
    select: { serviceLines: true },
  });
  if (!client.serviceLines.includes("CONSULTORIA_PF"))
    throw new ValidationError(
      "Este cliente não contratou a Consultoria Financeira Pessoa Física.",
    );
  return ensurePfJourney(actor, clientId);
}

function dateOrNull(v: unknown, label: string): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) return null;
  if (!isValidLocalDate(s))
    throw new ValidationError(`${label}: data inválida.`);
  return s;
}

/** Início dos 30 dias, bônus do app, pagamento e observações. As reuniões têm a própria aba. */
export async function savePfDates(
  actor: Actor,
  clientId: string,
  raw: Record<string, unknown>,
) {
  const j = await load(actor, clientId);
  const startDate = dateOrNull(raw.startDate, "Início");
  const appBonusStart = dateOrNull(raw.appBonusStart, "Início do bônus do app");
  const paidAt = dateOrNull(raw.paidAt, "Pagamento");
  const notes = text(raw.notes);
  await prisma.$transaction(async (tx) => {
    await tx.pfJourney.update({
      where: { id: j.id },
      data: {
        startDate: d(startDate),
        appBonusStart: d(appBonusStart),
        paidAt: d(paidAt),
        notes,
      },
    });
    await log(tx, actor, j.id, clientId, "datas e dados atualizados");
  });
}

export async function setPfStatus(
  actor: Actor,
  clientId: string,
  status: string,
) {
  if (!(PF_STATUSES as readonly string[]).includes(status))
    throw new ValidationError("Status inválido.");
  const j = await load(actor, clientId);
  const s = status as PfStatus;
  if (
    (s === "ATIVO_APLICATIVO" || s === "ATIVO_ACOMPANHAMENTO") &&
    !j.continuity
  )
    throw new ValidationError(
      "Registre a decisão de continuidade antes de ativar o cliente.",
    );
  await prisma.$transaction(async (tx) => {
    await tx.pfJourney.update({ where: { id: j.id }, data: { status: s } });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      `status: ${PF_STATUS_LABEL[j.status as PfStatus]} → ${PF_STATUS_LABEL[s]}`,
    );
  });
}

export async function setPfContinuity(
  actor: Actor,
  clientId: string,
  value: string,
) {
  if (!(PF_CONTINUITY as readonly string[]).includes(value))
    throw new ValidationError("Opção de continuidade inválida.");
  const j = await load(actor, clientId);
  const c = value as PfContinuity;
  const status = statusForContinuity(c);
  await prisma.$transaction(async (tx) => {
    await tx.pfJourney.update({
      where: { id: j.id },
      data: { continuity: c, status },
    });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      `continuidade registrada: ${PF_CONTINUITY_LABEL[c]}`,
    );
  });
}

/** Marca/desmarca um item do checklist. A etapa muda de situação e, ao concluir o último item, o status avança. */
export async function togglePfItem(
  actor: Actor,
  clientId: string,
  key: string,
) {
  const valid = PF_STAGES.some((s) =>
    s.items.some((_, i) => itemKey(s.n, i) === key),
  );
  if (!valid) throw new ValidationError("Item inválido.");
  const j = await load(actor, clientId);
  const done = new Set(j.doneItems);
  const wasDone = done.has(key);
  if (wasDone) done.delete(key);
  else done.add(key);
  const stage = PF_STAGES.find((s) => s.n === Number(key.split(".")[0]))!;
  const newStatus = stageStatusFromItems(stage.n, done);
  const advance =
    !wasDone &&
    newStatus === "CONCLUIDA" &&
    PF_STATUSES.indexOf(stage.doneStatus) >
      PF_STATUSES.indexOf(j.status as PfStatus) &&
    PF_STATUSES.indexOf(j.status as PfStatus) <
      PF_STATUSES.indexOf("AGUARDANDO_DECISAO");
  const t = d(today());
  await prisma.$transaction(async (tx) => {
    const rec = await tx.pfStage.findUnique({
      where: { journeyId_stage: { journeyId: j.id, stage: stage.n } },
    });
    const stageData = {
      status:
        rec?.status === "PENDENTE" && newStatus !== "CONCLUIDA"
          ? ("PENDENTE" as const)
          : newStatus,
      startedAt: rec?.startedAt ?? (newStatus === "NAO_INICIADA" ? null : t),
      completedAt: newStatus === "CONCLUIDA" ? (rec?.completedAt ?? t) : null,
    };
    await tx.pfStage.upsert({
      where: { journeyId_stage: { journeyId: j.id, stage: stage.n } },
      create: { journeyId: j.id, stage: stage.n, ...stageData },
      update: stageData,
    });
    await tx.pfJourney.update({
      where: { id: j.id },
      data: {
        doneItems: [...done],
        ...(advance ? { status: stage.doneStatus } : {}),
      },
    });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      `${wasDone ? "reaberto" : "concluído"}: ${stage.name}, item ${Number(key.split(".")[1]) + 1}${advance ? ` — status: ${PF_STATUS_LABEL[stage.doneStatus]}` : ""}`,
    );
  });
}

/** Ajuste manual de uma etapa: situação, datas, pendências, observações e responsável. */
export async function savePfStage(
  actor: Actor,
  clientId: string,
  stage: number,
  raw: Record<string, unknown>,
) {
  const def = PF_STAGES.find((s) => s.n === stage);
  if (!def) throw new ValidationError("Etapa inválida.");
  const status = String(raw.status ?? "");
  if (!(PF_STAGE_STATUSES as readonly string[]).includes(status))
    throw new ValidationError("Situação da etapa inválida.");
  const startedAt = dateOrNull(raw.startedAt, "Início da etapa");
  let completedAt = dateOrNull(raw.completedAt, "Conclusão da etapa");
  if (startedAt && completedAt && completedAt < startedAt)
    throw new ValidationError(
      "A conclusão não pode ser antes do início da etapa.",
    );
  if (status === "CONCLUIDA" && !completedAt) completedAt = today();
  if (status !== "CONCLUIDA") completedAt = null;
  const j = await load(actor, clientId);
  const advance =
    status === "CONCLUIDA" &&
    PF_STATUSES.indexOf(def.doneStatus) >
      PF_STATUSES.indexOf(j.status as PfStatus) &&
    PF_STATUSES.indexOf(j.status as PfStatus) <
      PF_STATUSES.indexOf("AGUARDANDO_DECISAO");
  const data = {
    status: status as PfStageStatus,
    startedAt: d(startedAt),
    completedAt: d(completedAt),
    pending: text(raw.pending, 2000),
    notes: text(raw.notes, 4000),
    responsible: text(raw.responsible, 120),
  };
  await prisma.$transaction(async (tx) => {
    await tx.pfStage.upsert({
      where: { journeyId_stage: { journeyId: j.id, stage } },
      create: { journeyId: j.id, stage, ...data },
      update: data,
    });
    if (advance)
      await tx.pfJourney.update({
        where: { id: j.id },
        data: { status: def.doneStatus },
      });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      `etapa ${stage} (${def.name}) atualizada${advance ? ` — status: ${PF_STATUS_LABEL[def.doneStatus]}` : ""}`,
    );
  });
}

const advanceTo = (current: string, target: PfStatus): PfStatus | null =>
  PF_STATUSES.indexOf(target) > PF_STATUSES.indexOf(current as PfStatus)
    ? target
    : null;
const KIND_AGENDADA: Partial<Record<PfMeetingKind, PfStatus>> = {
  REUNIAO_1: "PRIMEIRA_REUNIAO_AGENDADA",
  REUNIAO_2: "SEGUNDA_REUNIAO_AGENDADA",
  REUNIAO_3: "TERCEIRA_REUNIAO_AGENDADA",
};
const KIND_REALIZADA: Partial<Record<PfMeetingKind, PfStatus>> = {
  REUNIAO_1: "DIAGNOSTICO_REALIZADO",
  REUNIAO_2: "EXECUCAO_EM_ANDAMENTO",
  REUNIAO_3: "CONSULTORIA_CONCLUIDA",
};

/** Cria ou atualiza uma reunião. As três da jornada existem uma vez cada; as mensais e extraordinárias podem ser várias. */
export async function savePfMeeting(
  actor: Actor,
  clientId: string,
  raw: Record<string, unknown>,
) {
  const kind = String(raw.kind ?? "");
  if (!(PF_MEETING_KINDS as readonly string[]).includes(kind))
    throw new ValidationError("Tipo de reunião inválido.");
  const k = kind as PfMeetingKind;
  const status = String(raw.status ?? "PREVISTA");
  if (!(PF_MEETING_STATUSES as readonly string[]).includes(status))
    throw new ValidationError("Situação da reunião inválida.");
  const plannedOn = dateOrNull(raw.plannedOn, "Data prevista");
  const doneOn = dateOrNull(raw.doneOn, "Data realizada");
  const time = text(raw.plannedTime, 5);
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw new ValidationError("Horário inválido. Use o formato 14:30.");
  if (status === "REALIZADA" && !doneOn)
    throw new ValidationError("Informe a data em que a reunião foi realizada.");
  if (status !== "REALIZADA" && doneOn)
    throw new ValidationError(
      "Só reuniões realizadas têm data de realização. Mude a situação para Realizada.",
    );
  const j = await load(actor, clientId);
  const existing = await prisma.pfMeeting.findMany({
    where: { journeyId: j.id },
  });
  const id = text(raw.id, 40);
  const target = (PF_CORE_MEETINGS as readonly string[]).includes(k)
    ? existing.find((m) => m.kind === k)
    : id
      ? existing.find((m) => m.id === id)
      : undefined;
  if (id && !existing.some((m) => m.id === id))
    throw new ValidationError("Reunião não encontrada.");
  // A ordem das três reuniões da jornada: a data de uma não pode ser antes da anterior.
  const dateOf = (
    m: { plannedOn: Date | null; doneOn: Date | null } | undefined,
  ) => (m ? iso(m.doneOn ?? m.plannedOn) : null);
  const mine = doneOn ?? plannedOn;
  const idx = (PF_CORE_MEETINGS as readonly string[]).indexOf(k);
  if (idx >= 0 && mine) {
    const before =
      idx > 0
        ? dateOf(existing.find((m) => m.kind === PF_CORE_MEETINGS[idx - 1]))
        : null;
    const after =
      idx < 2
        ? dateOf(existing.find((m) => m.kind === PF_CORE_MEETINGS[idx + 1]))
        : null;
    if (before && mine < before)
      throw new ValidationError(
        `${PF_MEETING_KIND_LABEL[k]} não pode ser antes de ${PF_MEETING_KIND_LABEL[PF_CORE_MEETINGS[idx - 1]]}.`,
      );
    if (after && mine > after)
      throw new ValidationError(
        `${PF_MEETING_KIND_LABEL[k]} não pode ser depois de ${PF_MEETING_KIND_LABEL[PF_CORE_MEETINGS[idx + 1]]}.`,
      );
  }
  const data = {
    kind: k,
    status: status as PfMeetingStatus,
    plannedOn: d(plannedOn),
    plannedTime: time,
    doneOn: d(doneOn),
    link: text(raw.link, 500),
    agenda: text(raw.agenda),
    notes: text(raw.notes, 8000),
    decisions: text(raw.decisions),
    guidance: text(raw.guidance),
    nextSteps: text(raw.nextSteps),
  };
  const newStatus =
    status === "REALIZADA"
      ? advanceTo(j.status, KIND_REALIZADA[k] ?? (j.status as PfStatus))
      : status === "PREVISTA" && plannedOn
        ? advanceTo(j.status, KIND_AGENDADA[k] ?? (j.status as PfStatus))
        : null;
  // Os 30 dias começam na primeira reunião. A data só é preenchida na primeira vez; remarcar não a muda.
  const startFromR1 = k === "REUNIAO_1" && mine && !j.startDate ? mine : null;
  await prisma.$transaction(async (tx) => {
    if (target) await tx.pfMeeting.update({ where: { id: target.id }, data });
    else await tx.pfMeeting.create({ data: { journeyId: j.id, ...data } });
    if (newStatus || startFromR1)
      await tx.pfJourney.update({
        where: { id: j.id },
        data: {
          ...(newStatus ? { status: newStatus } : {}),
          ...(startFromR1 ? { startDate: d(startFromR1) } : {}),
        },
      });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      `${PF_MEETING_KIND_LABEL[k]}: ${status === "REALIZADA" ? "realizada" : status === "PREVISTA" ? "agendada" : status.toLowerCase()}${mine ? ` em ${mine.slice(8, 10)}/${mine.slice(5, 7)}` : ""}${startFromR1 ? " — início dos 30 dias definido" : ""}${newStatus ? ` — status: ${PF_STATUS_LABEL[newStatus]}` : ""}`,
    );
  });
}

export async function deletePfMeeting(
  actor: Actor,
  clientId: string,
  id: string,
) {
  const j = await load(actor, clientId);
  const m = await prisma.pfMeeting.findFirst({
    where: { id, journeyId: j.id },
  });
  if (!m) throw new ValidationError("Reunião não encontrada.");
  if ((PF_CORE_MEETINGS as readonly string[]).includes(m.kind))
    throw new ValidationError(
      "As três reuniões da jornada não são excluídas. Mude a situação para Cancelada ou Remarcada.",
    );
  await prisma.$transaction(async (tx) => {
    await tx.pfMeeting.delete({ where: { id } });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      `${PF_MEETING_KIND_LABEL[m.kind as PfMeetingKind]} excluída`,
    );
  });
}

/** Perfil da cliente para o planejamento. */
export async function savePfProfile(
  actor: Actor,
  clientId: string,
  raw: Record<string, unknown>,
) {
  const j = await load(actor, clientId);
  const data = {
    profession: text(raw.profession, 120),
    city: text(raw.city, 120),
    relevantInfo: text(raw.relevantInfo),
    incomeSources: text(raw.incomeSources),
    goals: text(raw.goals),
    difficulties: text(raw.difficulties),
    internalNotes: text(raw.internalNotes),
  };
  await prisma.$transaction(async (tx) => {
    await tx.pfProfile.upsert({
      where: { journeyId: j.id },
      create: { journeyId: j.id, ...data },
      update: data,
    });
    await log(tx, actor, j.id, clientId, "perfil da cliente atualizado");
  });
}

/** Cria ou atualiza uma ação do plano. Concluir registra a data de conclusão; reabrir a limpa. */
export async function savePfAction(
  actor: Actor,
  clientId: string,
  raw: Record<string, unknown>,
) {
  const description = text(raw.description, 500);
  if (!description) throw new ValidationError("Descreva a ação.");
  const status = String(raw.status ?? "PENDENTE");
  if (!(PF_ACTION_STATUSES as readonly string[]).includes(status))
    throw new ValidationError("Situação da ação inválida.");
  const dueOn = dateOrNull(raw.dueOn, "Prazo");
  const j = await load(actor, clientId);
  const id = text(raw.id, 40);
  const prev = id
    ? await prisma.pfAction.findFirst({ where: { id, journeyId: j.id } })
    : null;
  if (id && !prev) throw new ValidationError("Ação não encontrada.");
  let doneOn = dateOrNull(raw.doneOn, "Conclusão");
  if (status === "CONCLUIDA")
    doneOn = doneOn ?? iso(prev?.doneOn ?? null) ?? today();
  else doneOn = null;
  const data = {
    description,
    responsible: text(raw.responsible, 120),
    dueOn: d(dueOn),
    status: status as PfActionStatus,
    notes: text(raw.notes, 2000),
    doneOn: d(doneOn),
  };
  await prisma.$transaction(async (tx) => {
    if (prev) await tx.pfAction.update({ where: { id: prev.id }, data });
    else await tx.pfAction.create({ data: { journeyId: j.id, ...data } });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      `plano de ação: ${prev ? "ação atualizada" : "ação criada"} — ${description.slice(0, 60)}`,
    );
  });
}

export async function deletePfAction(
  actor: Actor,
  clientId: string,
  id: string,
) {
  const j = await load(actor, clientId);
  const a = await prisma.pfAction.findFirst({ where: { id, journeyId: j.id } });
  if (!a) throw new ValidationError("Ação não encontrada.");
  await prisma.$transaction(async (tx) => {
    await tx.pfAction.delete({ where: { id } });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      `plano de ação: ação excluída — ${a.description.slice(0, 60)}`,
    );
  });
}

/** Lista para a página ROSAN LIFE, já com progresso e pontos de atenção da consultoria. */
export async function listPfClients(actor: Actor) {
  assertCan(actor, "clients.manage");
  const clients = await prisma.client.findMany({
    where: {
      organizationId: actor.organizationId,
      archivedAt: null,
      serviceLines: { has: "CONSULTORIA_PF" },
      ...(actor.role === "ADMIN"
        ? {}
        : { members: { some: { userId: actor.userId } } }),
    },
    select: {
      id: true,
      tradeName: true,
      contactEmail: true,
      contactName: true,
      pfJourney: { include: { stages: true, meetings: true, actions: true } },
    },
    orderBy: { tradeName: "asc" },
  });
  const t = today();
  return clients.map((c) => {
    const j = c.pfJourney;
    const dl = pfDeadlines({
      startDate: iso(j?.startDate ?? null),
      appBonusStart: iso(j?.appBonusStart ?? null),
    });
    const status = (j?.status ?? "NOVO_INTERESSADO") as PfStatus;
    const stages = PF_STAGES.map((def) => ({
      stage: def.n,
      status: (j?.stages.find((x) => x.stage === def.n)?.status ??
        stageStatusFromItems(def.n, j?.doneItems ?? [])) as PfStageStatus,
    }));
    const meetings = (j?.meetings ?? []).map((m) => ({
      kind: m.kind as PfMeetingKind,
      status: m.status as PfMeetingStatus,
      plannedOn: iso(m.plannedOn),
    }));
    const actions = (j?.actions ?? []).map((a) => ({
      status: a.status as PfActionStatus,
      dueOn: iso(a.dueOn),
    }));
    const next =
      meetings
        .filter(
          (m) => m.status === "PREVISTA" && m.plannedOn && m.plannedOn >= t,
        )
        .sort((a, b) => a.plannedOn!.localeCompare(b.plannedOn!))[0] ?? null;
    return {
      id: c.id,
      name: c.tradeName,
      email: c.contactEmail,
      status,
      startDate: iso(j?.startDate ?? null),
      endDate: dl.endDate,
      appBonusEnd: dl.appBonusEnd,
      appInvitedAt: j?.appInvitedAt ?? null,
      paid: !!j?.paidAt,
      continuity: (j?.continuity ?? null) as PfContinuity | null,
      progress: pfProgress(stages),
      nextMeeting: next,
      alerts: pfAlerts({
        today: t,
        status,
        endDate: dl.endDate,
        meetings,
        stages,
        actions,
      }),
    };
  });
}

/** Pede ao ROSAN LIFE um convite para o e-mail do cliente e o envia. Sem e-mail configurado, devolve o link para copiar. */
export async function inviteToRosanLife(
  actor: Actor,
  clientId: string,
): Promise<{ sent: boolean; link: string; email: string }> {
  const j = await load(actor, clientId);
  const client = await prisma.client.findUniqueOrThrow({
    where: { id: clientId },
    select: { contactEmail: true, contactName: true, tradeName: true },
  });
  if (!client.contactEmail)
    throw new ValidationError(
      "Cadastre o e-mail do cliente (Contato principal) antes de enviar o convite.",
    );
  const base = (process.env.ROSAN_LIFE_URL ?? "").replace(/\/$/, "");
  const secret = process.env.CENTRAL_API_SECRET;
  if (!base || !secret)
    throw new ValidationError(
      "A ligação com o ROSAN LIFE ainda não foi configurada (ROSAN_LIFE_URL e CENTRAL_API_SECRET).",
    );
  let link: string;
  try {
    const res = await fetch(`${base}/api/central/convite`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${secret}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: client.contactEmail,
        name: client.contactName ?? client.tradeName,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as {
      link?: string;
      erro?: string;
    };
    if (!res.ok || !data.link)
      throw new ValidationError(
        data.erro ?? `O ROSAN LIFE recusou o pedido (${res.status}).`,
      );
    link = data.link;
  } catch (e) {
    if (e instanceof ValidationError) throw e;
    throw new ValidationError(
      "Não foi possível falar com o ROSAN LIFE agora. Tente de novo em instantes.",
    );
  }
  let sent = false;
  if (mailConfigured())
    sent = (
      await sendRosanLifeInviteEmail(
        client.contactEmail,
        client.contactName ?? client.tradeName,
        link,
      )
    ).ok;
  await prisma.$transaction(async (tx) => {
    await tx.pfJourney.update({
      where: { id: j.id },
      data: { appInvitedAt: new Date() },
    });
    await log(
      tx,
      actor,
      j.id,
      clientId,
      sent
        ? `convite do ROSAN LIFE enviado para ${client.contactEmail}`
        : `convite do ROSAN LIFE gerado para ${client.contactEmail} (link copiado, e-mail não enviado)`,
    );
  });
  return { sent, link, email: client.contactEmail };
}
