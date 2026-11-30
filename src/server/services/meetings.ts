import { isValidLocalDate, instantToLocalDate, dbDateToLocalDate, localDateToDbDate } from "@/domain/dates";
import { MEETING_FORMAT, MEETING_STATUS, MEETING_TYPE, UPCOMING_STATUSES, safeLink, type MeetingStatus } from "@/domain/meetings";
import { NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { tplMeeting } from "../notify-templates";
import { APP_TIMEZONE } from "../config";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { notifyClient } from "./notify";
import { assertPortalClient, type PortalSession } from "./portal-auth";

/**
 * Reuniões do cliente. Cadastradas uma vez na Central e lidas pelo portal.
 * A agenda pessoal (Appointment) não é tocada: só reuniões novas usam este cadastro.
 */

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const dmy = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const whenText = (date: string, start: string, end?: string | null) => `${dmy(date)} às ${start.replace(":", "h")}${end ? ` até ${end.replace(":", "h")}` : ""}`;

function parse(raw: Record<string, unknown>, current?: { format: string }) {
  const title = clean(raw.title, 200);
  if (title.length < 3) throw new ValidationError("Informe o assunto da reunião.");
  const date = clean(raw.date, 10);
  if (!isValidLocalDate(date)) throw new ValidationError("Informe uma data válida.");
  const startTime = clean(raw.startTime, 5);
  if (!TIME.test(startTime)) throw new ValidationError("Informe o horário de início.");
  const endTime = clean(raw.endTime, 5) || null;
  if (endTime && (!TIME.test(endTime) || endTime <= startTime)) throw new ValidationError("O término precisa ser depois do início.");
  const format = clean(raw.format, 12) || current?.format || "ONLINE";
  if (!(format in MEETING_FORMAT)) throw new ValidationError("Formato inválido.");
  const meetingType = clean(raw.meetingType, 20) || "OUTRA";
  if (!(meetingType in MEETING_TYPE)) throw new ValidationError("Tipo de reunião inválido.");
  const rawLink = clean(raw.link, 500);
  const link = format === "ONLINE" ? safeLink(rawLink) : null;
  if (format === "ONLINE" && rawLink && !link) throw new ValidationError("O link precisa começar com https://.");
  const location = format === "PRESENCIAL" ? clean(raw.location, 300) || null : null;
  if (format === "PRESENCIAL" && !location) throw new ValidationError("Informe o local da reunião presencial.");
  return { title, date, startTime, endTime, format, meetingType, link, location, description: clean(raw.description, 4000) || null };
}

async function note(meetingId: string, organizationId: string, kind: string, authorName: string | null, summary: string) {
  return prisma.clientMeetingEvent.create({ data: { meetingId, organizationId, kind, authorName, summary } });
}

async function notify(m: { id: string; organizationId: string; clientId: string; title: string }, clientName: string, kind: "created" | "changed" | "cancelled", when: string, eventId: string, baseUrl: string) {
  return notifyClient({ organizationId: m.organizationId, clientId: m.clientId, kind: `MEETING_${kind.toUpperCase()}`, dedupeBase: `meeting:${eventId}`, render: (u) => tplMeeting(u.name, clientName, kind, m.title, when, `${baseUrl}/reunioes`) });
}

export async function createMeeting(actor: Actor, clientId: string, raw: Record<string, unknown>, opts: { baseUrl: string; notify?: boolean }) {
  await assertClientAccess(actor, clientId);
  const d = parse(raw);
  const client = await prisma.client.findUniqueOrThrow({ where: { id: clientId }, select: { tradeName: true } });
  const m = await prisma.clientMeeting.create({ data: { organizationId: actor.organizationId, clientId, ...d, date: localDateToDbDate(d.date), createdById: actor.userId } });
  const ev = await note(m.id, actor.organizationId, "CRIADA", actor.name, `Reunião agendada para ${whenText(d.date, d.startTime, d.endTime)}.`);
  if (opts.notify !== false) await notify(m, client.tradeName, "created", whenText(d.date, d.startTime, d.endTime), ev.id, opts.baseUrl);
  return m;
}

const label = (k: string, v: string | null) => `${k}: ${v ?? "—"}`;

/** Edita ou reagenda. Mudança de data, horário, link ou local avisa o cliente; o histórico guarda o que mudou e quem mudou. */
export async function updateMeeting(actor: Actor, id: string, raw: Record<string, unknown>, opts: { baseUrl: string }) {
  const cur = await ownMeeting(actor, id);
  if (cur.status === "CANCELADA" || cur.status === "REALIZADA") throw new ValidationError("Esta reunião já foi encerrada. Crie uma nova reunião.");
  const d = parse(raw, cur);
  const before = { date: dbDateToLocalDate(cur.date), startTime: cur.startTime, endTime: cur.endTime, link: cur.link, location: cur.location, format: cur.format, title: cur.title, description: cur.description, meetingType: cur.meetingType };
  const changes: string[] = [];
  const important: string[] = [];
  if (before.date !== d.date) { changes.push(`data ${dmy(before.date)} → ${dmy(d.date)}`); important.push("date"); }
  if (before.startTime !== d.startTime || before.endTime !== d.endTime) { changes.push(`horário ${before.startTime}${before.endTime ? `–${before.endTime}` : ""} → ${d.startTime}${d.endTime ? `–${d.endTime}` : ""}`); important.push("time"); }
  if (before.format !== d.format) { changes.push(`formato ${MEETING_FORMAT[before.format as "ONLINE"]} → ${MEETING_FORMAT[d.format as "ONLINE"]}`); important.push("format"); }
  if (before.link !== d.link) { changes.push(label("link", d.link ? "atualizado" : "removido")); important.push("link"); }
  if (before.location !== d.location) { changes.push(label("local", d.location)); important.push("location"); }
  if (before.title !== d.title) changes.push("assunto atualizado");
  if (before.description !== d.description) changes.push("descrição atualizada");
  if (before.meetingType !== d.meetingType) changes.push("tipo atualizado");
  if (changes.length === 0) return cur;
  const rescheduled = important.includes("date") || important.includes("time");
  const m = await prisma.clientMeeting.update({ where: { id }, data: { ...d, date: localDateToDbDate(d.date), status: rescheduled ? "REAGENDADA" : cur.status } });
  const ev = await note(id, actor.organizationId, rescheduled ? "REAGENDADA" : "EDITADA", actor.name, `Alterado: ${changes.join("; ")}.`);
  if (important.length > 0) await notify(m, cur.client.tradeName, "changed", whenText(d.date, d.startTime, d.endTime), ev.id, opts.baseUrl);
  return m;
}

/** Marca como realizada ou cancelada (cancelamento avisa o cliente). */
export async function setMeetingStatus(actor: Actor, id: string, status: MeetingStatus, opts: { baseUrl: string; reason?: string }) {
  const cur = await ownMeeting(actor, id);
  if (!(status in MEETING_STATUS)) throw new ValidationError("Status inválido.");
  if (cur.status === status) throw new ValidationError("A reunião já está com este status.");
  if (status === "AGENDADA" || status === "REAGENDADA") throw new ValidationError("Para reagendar, edite a data e o horário.");
  const m = await prisma.clientMeeting.update({ where: { id }, data: { status } });
  const reason = clean(opts.reason, 300);
  const ev = await note(id, actor.organizationId, status === "CANCELADA" ? "CANCELADA" : "REALIZADA", actor.name, status === "CANCELADA" ? `Reunião cancelada${reason ? `: ${reason}` : ""}.` : "Reunião marcada como realizada.");
  if (status === "CANCELADA") await notify(m, cur.client.tradeName, "cancelled", whenText(dbDateToLocalDate(cur.date), cur.startTime), ev.id, opts.baseUrl);
  return m;
}

async function ownMeeting(actor: Actor, id: string) {
  const m = await prisma.clientMeeting.findFirst({ where: { id, organizationId: actor.organizationId }, include: { client: { select: { tradeName: true } } } });
  if (!m) throw new NotFoundError("Reunião não encontrada.");
  await assertClientAccess(actor, m.clientId);
  return m;
}

export async function listMeetings(actor: Actor, clientId: string) {
  await assertClientAccess(actor, clientId);
  return prisma.clientMeeting.findMany({ where: { organizationId: actor.organizationId, clientId }, orderBy: [{ date: "desc" }, { startTime: "desc" }], include: { events: { orderBy: { createdAt: "asc" } }, minute: { select: { id: true } } }, take: 200 });
}

/** Reuniões sem ata, para vincular ao criar uma ata (sem cadastrar duas vezes). */
export async function meetingsWithoutMinute(actor: Actor, clientId: string) {
  await assertClientAccess(actor, clientId);
  return prisma.clientMeeting.findMany({ where: { organizationId: actor.organizationId, clientId, minute: null, status: { not: "CANCELADA" } }, orderBy: { date: "desc" }, take: 50 });
}

/** Leitura do portal: nada interno, e só link https válido. */
export async function portalMeetings(session: PortalSession, clientId: string, now = new Date()) {
  assertPortalClient(session, clientId);
  const rows = await prisma.clientMeeting.findMany({ where: { organizationId: session.user.organizationId, clientId }, orderBy: [{ date: "asc" }, { startTime: "asc" }], take: 300 });
  const today = instantToLocalDate(now, APP_TIMEZONE);
  const view = (m: (typeof rows)[number]) => ({ id: m.id, title: m.title, date: dbDateToLocalDate(m.date), startTime: m.startTime, endTime: m.endTime, format: m.format, link: m.format === "ONLINE" ? safeLink(m.link) : null, location: m.format === "PRESENCIAL" ? m.location : null, description: m.description, status: m.status });
  const upcoming = rows.filter((m) => UPCOMING_STATUSES.includes(m.status as MeetingStatus) && dbDateToLocalDate(m.date) >= today).map(view);
  const history = rows.filter((m) => !(UPCOMING_STATUSES.includes(m.status as MeetingStatus) && dbDateToLocalDate(m.date) >= today)).map(view).reverse();
  return { upcoming, history, next: upcoming[0] ?? null };
}
