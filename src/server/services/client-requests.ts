import { OPEN_STATUSES, REQUEST_CHANNEL, REQUEST_KIND, REQUEST_STATUS, type RequestKind, type RequestStatus } from "@/domain/client-requests";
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
export type { RequestKind };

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

export interface QuestionInput { standardId?: string; label?: string; type?: string; required?: boolean; parentIndex?: number | null; docOnYes?: boolean; docLabel?: string }

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dmy = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

/** Monta as perguntas da solicitação a partir da biblioteca (copiando o texto) e/ou perguntas personalizadas. */
async function resolveQuestions(organizationId: string, list: QuestionInput[]) {
  if (list.length > 20) throw new ValidationError("No máximo 20 perguntas por solicitação.");
  const ids = list.map((q) => q.standardId).filter((x): x is string => !!x);
  const lib = ids.length ? await prisma.standardQuestion.findMany({ where: { id: { in: ids }, organizationId } }) : [];
  const byId = new Map(lib.map((l) => [l.id, l]));
  return list.map((q, i) => {
    const std = q.standardId ? byId.get(q.standardId) : undefined;
    if (q.standardId && !std) throw new ValidationError("Pergunta da biblioteca não encontrada.");
    const label = clean(std?.label ?? q.label, 300);
    if (label.length < 3) throw new ValidationError(`Escreva a pergunta ${i + 1}.`);
    const type = std?.type ?? (q.type === "YES_NO" ? "YES_NO" : "TEXT");
    const docOnYes = type === "YES_NO" && (std?.docOnYes ?? !!q.docOnYes);
    const parentIndex = q.parentIndex ?? null;
    if (parentIndex !== null && (parentIndex < 0 || parentIndex >= i || (list[parentIndex]?.type === "TEXT" && !list[parentIndex]?.standardId))) throw new ValidationError("A pergunta condicionada precisa vir depois de uma pergunta de sim ou não.");
    return { standardId: std?.id ?? null, label, type, required: q.required !== false, parentIndex, docOnYes, docLabel: docOnYes ? clean(std?.docLabel ?? q.docLabel, 80) || "Documento" : null };
  });
}

async function saveQuestions(tx: Pick<typeof prisma, "clientRequestQuestion">, organizationId: string, requestId: string, qs: Awaited<ReturnType<typeof resolveQuestions>>) {
  const created: string[] = [];
  for (let i = 0; i < qs.length; i++) {
    const q = qs[i]!;
    const row = await tx.clientRequestQuestion.create({ data: { organizationId, requestId, position: i, label: q.label, type: q.type, required: q.required, parentId: q.parentIndex !== null ? created[q.parentIndex] ?? null : null, docOnYes: q.docOnYes, docLabel: q.docLabel, standardId: q.standardId } });
    created.push(row.id);
  }
}

export async function createRequest(actor: Actor, clientId: string, raw: Record<string, unknown>, questions: QuestionInput[] = []) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  const kind = String(raw.kind ?? "GERAL");
  if (!(kind in REQUEST_KIND)) throw new ValidationError("Tipo de pendência inválido.");
  let amount: number | null = null;
  let occurredOn: string | null = null;
  const bank = clean(raw.bank, 80) || null;
  if (kind === "VALOR") {
    amount = Number(String(raw.amount ?? "").replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) throw new ValidationError("Informe o valor a identificar.");
    occurredOn = clean(raw.occurredOn, 10);
    if (!occurredOn || !isValidLocalDate(occurredOn)) throw new ValidationError("Informe a data do lançamento.");
  }
  const generated = kind === "VALOR" ? `Identificar lançamento de ${brl(amount!)} em ${occurredOn!.slice(8, 10)}/${occurredOn!.slice(5, 7)}` : "";
  const title = clean(raw.title, 200) || generated;
  if (title.length < 3) throw new ValidationError("Informe um título para a pendência.");
  const description = clean(raw.description, 4000) || (kind === "VALOR" ? "Precisamos identificar este lançamento para fechar a conciliação." : "");
  if (!description) throw new ValidationError("Descreva a pendência.");
  if ((kind === "VALOR" || kind === "INFORMACAO") && questions.length === 0) throw new ValidationError("Escolha ao menos uma pergunta para o cliente responder.");
  const due = clean(raw.dueOn, 10);
  if (due && !isValidLocalDate(due)) throw new ValidationError("Prazo inválido.");
  const category = kind === "VALOR" ? "Valor a identificar" : clean(raw.category, 80) || null;
  const qs = await resolveQuestions(actor.organizationId, questions);
  for (let attempt = 0; attempt < 4; attempt++) {
    const last = await prisma.clientRequest.aggregate({ where: { organizationId: actor.organizationId }, _max: { seq: true } });
    const seq = (last._max.seq ?? 0) + 1;
    try {
      return await prisma.$transaction(async (tx) => {
        const row = await tx.clientRequest.create({ data: { organizationId: actor.organizationId, clientId, code: `PEN-${String(seq).padStart(4, "0")}`, seq, kind, category, title, description, orientation: clean(raw.orientation, 1000) || null, channel: channelOf(raw.channel), amount, occurredOn: occurredOn ? localDateToDbDate(occurredOn) : null, bank, dueOn: due ? localDateToDbDate(due) : null, createdById: actor.userId } });
        await saveQuestions(tx, actor.organizationId, row.id, qs);
        await tx.clientRequestEvent.create({ data: { requestId: row.id, organizationId: actor.organizationId, kind: "CRIADA", authorType: "GESTORA", authorName: actor.name, body: "Rascunho criado.", visibleToClient: false } });
        return row;
      });
    } catch (e) {
      if (attempt === 3) throw e;
    }
  }
  throw new ValidationError("Não foi possível criar a pendência. Tente novamente.");
}

/** Substitui as perguntas de uma solicitação ainda em rascunho (sem respostas, então nada se perde). */
export async function setRequestQuestions(actor: Actor, id: string, questions: QuestionInput[]) {
  const r = await own(actor, id);
  if (r.status !== "RASCUNHO") throw new ValidationError("Só é possível trocar as perguntas enquanto a solicitação é rascunho.");
  const qs = await resolveQuestions(actor.organizationId, questions);
  await prisma.$transaction(async (tx) => {
    await tx.clientRequestQuestion.deleteMany({ where: { requestId: id } });
    await saveQuestions(tx, actor.organizationId, id, qs);
  });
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

const STAFF_STATUSES = ["PUBLICADA", "EM_ANALISE", "AGUARDANDO_CLIENTE", "CONCLUIDA", "CANCELADA"] as const;
type StaffStatus = (typeof STAFF_STATUSES)[number];

/**
 * Mudança de status feita pela equipe, pendência por pendência. O histórico guarda quem mudou e quando.
 * Ao devolver para o cliente (Pendente ou Aguardando retorno), a observação vira a nova orientação mostrada no portal.
 */
export async function setRequestStatus(actor: Actor, id: string, input: { status: StaffStatus; note?: string; notifyClient?: boolean; baseUrl: string }) {
  const r = await own(actor, id);
  if (r.status === "RASCUNHO") throw new ValidationError("Publique a pendência antes de mudar o status.");
  if (!(STAFF_STATUSES as readonly string[]).includes(input.status)) throw new ValidationError("Status inválido.");
  if (r.status === input.status) throw new ValidationError("A pendência já está com este status.");
  const note = clean(input.note, 1000);
  const toClient = input.status === "PUBLICADA" || input.status === "AGUARDANDO_CLIENTE";
  if (toClient && !note) throw new ValidationError("Escreva o que o cliente precisa fazer. Essa orientação aparece no portal.");
  const closing = input.status === "CONCLUIDA" || input.status === "CANCELADA";
  await prisma.clientRequest.update({ where: { id }, data: { status: input.status, concludedAt: closing ? new Date() : null, ...(toClient ? { orientation: note } : {}) } });
  const ev = await event(id, actor.organizationId, { kind: "STATUS", authorName: actor.name, body: note || null, toStatus: input.status });
  await prisma.auditEvent.create({ data: { organizationId: actor.organizationId, actorId: actor.userId, entityType: "Client", entityId: r.clientId, clientId: r.clientId, action: "request.status", summary: `${r.code}: ${REQUEST_STATUS[r.status as RequestStatus]} → ${REQUEST_STATUS[input.status]}.` } });
  if (input.notifyClient || toClient) await notifyUpdate(r.organizationId, r.clientId, r.client.tradeName, ev.id, input.baseUrl);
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
  const rows = await prisma.clientRequest.findMany({
    where: { organizationId: session.user.organizationId, clientId, status: { not: "RASCUNHO" } },
    orderBy: [{ publishedAt: "desc" }], take: 200,
    select: {
      id: true, code: true, kind: true, category: true, title: true, description: true, orientation: true, channel: true, status: true, dueOn: true, publishedAt: true, concludedAt: true, amount: true, occurredOn: true, bank: true,
      events: { where: { visibleToClient: true }, orderBy: { createdAt: "asc" }, select: { id: true, kind: true, authorName: true, body: true, toStatus: true, createdAt: true } },
      questions: {
        orderBy: { position: "asc" },
        select: { id: true, label: true, type: true, required: true, parentId: true, docOnYes: true, docLabel: true, answers: { orderBy: { round: "asc" }, select: { id: true, round: true, body: true, status: true, userName: true, sentAt: true } } },
      },
    },
  });
  return rows.map((r) => ({ ...r, amount: r.amount ? r.amount.toNumber() : null }));
}

export { OPEN_STATUSES };
