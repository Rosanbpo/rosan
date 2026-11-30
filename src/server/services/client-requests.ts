import { OPEN_STATUSES, REQUEST_CHANNEL, REQUEST_KIND, REQUEST_STATUS, type RequestStatus } from "@/domain/client-requests";
import { isValidLocalDate, localDateToDbDate } from "@/domain/dates";
import { NotFoundError, ValidationError, assertCan, type Actor } from "@/domain/permissions";
import { prisma } from "../db";
import { tplRequestUpdated, tplRequestsPublished } from "../notify-templates";
import { assertClientAccess } from "./access";
import { notifyClient } from "./notify";
import { assertPortalClient, type PortalSession } from "./portal-auth";

/**
 * Pendências do cliente. Regras:
 * - RASCUNHO nunca aparece no portal e nunca gera e-mail; só a publicação notifica.
 * - O portal só consulta: o cliente não responde, não edita e não muda status. Ele retorna por WhatsApp ou e-mail.
 * - Só a equipe Rosan altera o status (Pendente → Em análise pela Rosan → Concluída) e dá baixa.
 */

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

async function event(requestId: string, organizationId: string, e: { kind: string; authorName?: string | null; body?: string | null; toStatus?: string | null; visibleToClient?: boolean; authorType?: "GESTORA" | "SISTEMA" }) {
  return prisma.clientRequestEvent.create({ data: { requestId, organizationId, kind: e.kind, authorType: e.authorType ?? "GESTORA", authorName: e.authorName ?? null, body: e.body ?? null, toStatus: e.toStatus ?? null, visibleToClient: e.visibleToClient ?? true } });
}

async function own(actor: Actor, id: string) {
  assertCan(actor, "clients.manage");
  const r = await prisma.clientRequest.findFirst({ where: { id, organizationId: actor.organizationId }, include: { client: { select: { tradeName: true } } } });
  if (!r) throw new NotFoundError("Pendência não encontrada.");
  await assertClientAccess(actor, r.clientId);
  return r;
}

function channelOf(v: unknown): string | null {
  const c = clean(v, 20);
  if (!c) return null;
  if (!(c in REQUEST_CHANNEL)) throw new ValidationError("Canal de retorno inválido.");
  return c;
}

export async function createRequest(actor: Actor, clientId: string, raw: Record<string, unknown>) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  const description = clean(raw.description, 4000);
  const title = clean(raw.title, 200);
  if (title.length < 3) throw new ValidationError("Informe um título para a pendência.");
  if (!description) throw new ValidationError("Descreva a pendência.");
  const kind = String(raw.kind ?? "GERAL");
  if (!(kind in REQUEST_KIND)) throw new ValidationError("Tipo de pendência inválido.");
  const due = clean(raw.dueOn, 10);
  if (due && !isValidLocalDate(due)) throw new ValidationError("Prazo inválido.");
  const category = kind === "DESPESA_A_IDENTIFICAR" ? "Despesa a Identificar" : clean(raw.category, 80) || null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const last = await prisma.clientRequest.aggregate({ where: { organizationId: actor.organizationId }, _max: { seq: true } });
    const seq = (last._max.seq ?? 0) + 1;
    try {
      const row = await prisma.clientRequest.create({ data: { organizationId: actor.organizationId, clientId, code: `PEN-${String(seq).padStart(4, "0")}`, seq, kind, category, title, description, orientation: clean(raw.orientation, 1000) || null, channel: channelOf(raw.channel), dueOn: due ? localDateToDbDate(due) : null, createdById: actor.userId } });
      await event(row.id, actor.organizationId, { kind: "CRIADA", authorName: actor.name, body: "Rascunho criado.", visibleToClient: false });
      return row;
    } catch (e) {
      if (attempt === 3) throw e;
    }
  }
  throw new ValidationError("Não foi possível criar a pendência. Tente novamente.");
}

/** Edita a pendência. Em rascunho é silencioso; já publicada, só avisa o cliente se `notifyClient` for marcado. */
export async function updateRequest(actor: Actor, id: string, raw: Record<string, unknown>, opts: { baseUrl: string; notifyClient?: boolean }) {
  const r = await own(actor, id);
  if (r.status === "CONCLUIDA" || r.status === "CANCELADA") throw new ValidationError("Esta pendência já foi encerrada.");
  const data: Record<string, unknown> = {};
  if (raw.title !== undefined) { const t = clean(raw.title, 200); if (t.length < 3) throw new ValidationError("Informe um título."); data.title = t; }
  if (raw.description !== undefined) { const d = clean(raw.description, 4000); if (!d) throw new ValidationError("Descreva a pendência."); data.description = d; }
  if (raw.orientation !== undefined) data.orientation = clean(raw.orientation, 1000) || null;
  if (raw.channel !== undefined) data.channel = channelOf(raw.channel);
  if (raw.dueOn !== undefined) { const due = clean(raw.dueOn, 10); if (due && !isValidLocalDate(due)) throw new ValidationError("Prazo inválido."); data.dueOn = due ? localDateToDbDate(due) : null; }
  if (raw.category !== undefined && r.kind !== "DESPESA_A_IDENTIFICAR") data.category = clean(raw.category, 80) || null;
  if (Object.keys(data).length === 0) return r;
  const row = await prisma.clientRequest.update({ where: { id }, data });
  if (r.status === "RASCUNHO") return row;
  const ev = await event(id, actor.organizationId, { kind: "EDITADA", authorName: actor.name, body: "Pendência atualizada." });
  if (opts.notifyClient) await notifyUpdate(r.organizationId, r.clientId, r.client.tradeName, ev.id, opts.baseUrl);
  return row;
}

export async function deleteDraft(actor: Actor, id: string) {
  const r = await own(actor, id);
  if (r.status !== "RASCUNHO") throw new ValidationError("Só rascunhos podem ser excluídos. Para encerrar uma pendência publicada, cancele-a.");
  await prisma.clientRequest.delete({ where: { id } });
}

/** Publica rascunhos do cliente (todos ou os informados). Gera UM e-mail agrupado por usuário do portal. */
export async function publishRequests(actor: Actor, clientId: string, opts: { ids?: string[]; baseUrl: string }) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  const client = await prisma.client.findFirst({ where: { id: clientId, organizationId: actor.organizationId }, select: { tradeName: true } });
  if (!client) throw new NotFoundError("Cliente não encontrado.");
  const drafts = await prisma.clientRequest.findMany({ where: { organizationId: actor.organizationId, clientId, status: "RASCUNHO", ...(opts.ids ? { id: { in: opts.ids } } : {}) }, select: { id: true } });
  if (drafts.length === 0) throw new ValidationError("Não há rascunhos para publicar.");
  const batchId = `lote-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const upd = await tx.clientRequest.updateMany({ where: { id: { in: drafts.map((d) => d.id) }, status: "RASCUNHO" }, data: { status: "PUBLICADA", publishedAt: now, batchId } });
    if (upd.count === 0) throw new ValidationError("Estas pendências já foram publicadas.");
    await tx.clientRequestEvent.createMany({ data: drafts.map((d) => ({ requestId: d.id, organizationId: actor.organizationId, kind: "PUBLICADA", authorType: "GESTORA", authorName: actor.name, body: "Publicada no portal.", toStatus: "PUBLICADA", visibleToClient: true })) });
    await tx.auditEvent.create({ data: { organizationId: actor.organizationId, actorId: actor.userId, entityType: "Client", entityId: clientId, clientId, action: "requests.published", summary: `${drafts.length} pendência(s) publicada(s) no portal.` } });
  });
  const published = await prisma.clientRequest.count({ where: { batchId } });
  const n = await notifyClient({
    organizationId: actor.organizationId, clientId, kind: "REQUESTS_PUBLISHED", dedupeBase: `requests:${batchId}`,
    render: (u) => tplRequestsPublished(u.name, client.tradeName, published, `${opts.baseUrl}/pendencias`),
  });
  return { published, batchId, recipients: n.recipients };
}

async function notifyUpdate(organizationId: string, clientId: string, clientName: string, eventId: string, baseUrl: string) {
  return notifyClient({ organizationId, clientId, kind: "REQUEST_UPDATED", dedupeBase: `req-update:${eventId}`, render: (u) => tplRequestUpdated(u.name, clientName, `${baseUrl}/pendencias`) });
}

/** Mudança de status feita pela equipe. O histórico guarda quem mudou e quando. Avisar o cliente por e-mail é opcional. */
export async function setRequestStatus(actor: Actor, id: string, input: { status: "PUBLICADA" | "EM_ANALISE" | "CONCLUIDA" | "CANCELADA"; note?: string; notifyClient?: boolean; baseUrl: string }) {
  const r = await own(actor, id);
  if (r.status === "RASCUNHO") throw new ValidationError("Publique a pendência antes de mudar o status.");
  if (r.status === input.status) throw new ValidationError("A pendência já está com este status.");
  if (!(input.status in REQUEST_STATUS) || input.status === ("RASCUNHO" as string)) throw new ValidationError("Status inválido.");
  const closing = input.status === "CONCLUIDA" || input.status === "CANCELADA";
  await prisma.clientRequest.update({ where: { id }, data: { status: input.status, concludedAt: closing ? new Date() : null } });
  const ev = await event(id, actor.organizationId, { kind: "STATUS", authorName: actor.name, body: clean(input.note, 1000) || null, toStatus: input.status });
  await prisma.auditEvent.create({ data: { organizationId: actor.organizationId, actorId: actor.userId, entityType: "Client", entityId: r.clientId, clientId: r.clientId, action: "request.status", summary: `${r.code}: ${REQUEST_STATUS[r.status as RequestStatus]} → ${REQUEST_STATUS[input.status]}.` } });
  if (input.notifyClient) await notifyUpdate(r.organizationId, r.clientId, r.client.tradeName, ev.id, input.baseUrl);
}

/** Anotação interna: o cliente nunca vê. */
export async function addInternalNote(actor: Actor, id: string, body: string) {
  const r = await own(actor, id);
  const text = clean(body, 2000);
  if (!text) throw new ValidationError("Escreva a nota.");
  await event(r.id, actor.organizationId, { kind: "NOTA_INTERNA", authorName: actor.name, body: text, visibleToClient: false });
}

export async function listClientRequests(actor: Actor, clientId: string) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  return prisma.clientRequest.findMany({ where: { organizationId: actor.organizationId, clientId }, orderBy: [{ seq: "desc" }], take: 200, include: { events: { orderBy: { createdAt: "asc" } } } });
}

/* ------------------------------------------------------------------ Portal (somente consulta) */

/** Pendências publicadas de UMA empresa, com o histórico de status visível ao cliente. Rascunhos e notas internas ficam de fora. */
export async function portalRequests(session: PortalSession, clientId: string) {
  assertPortalClient(session, clientId);
  return prisma.clientRequest.findMany({
    where: { organizationId: session.user.organizationId, clientId, status: { not: "RASCUNHO" } },
    orderBy: [{ publishedAt: "desc" }], take: 200,
    select: {
      id: true, code: true, kind: true, category: true, title: true, description: true, orientation: true, channel: true, status: true, dueOn: true, publishedAt: true, concludedAt: true,
      events: { where: { visibleToClient: true }, orderBy: { createdAt: "asc" }, select: { id: true, kind: true, authorName: true, body: true, toStatus: true, createdAt: true } },
    },
  });
}

export { OPEN_STATUSES };
