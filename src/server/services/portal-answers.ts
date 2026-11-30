import { CLIENT_CAN_ANSWER, missingRequired, REQUEST_STATUS, type RequestStatus } from "@/domain/client-requests";
import { assertCan, ForbiddenError, NotFoundError, ValidationError, type Actor } from "@/domain/permissions";
import { prisma } from "../db";
import { assertClientAccess, clientScope } from "./access";
import { assertPortalClient, type PortalSession } from "./portal-auth";

/**
 * Retornos do cliente pelo portal. O cliente responde às perguntas e declara envio de documentos por e-mail,
 * mas NUNCA conclui nada: quem confere e conclui é a Rosan. Nada aqui lê caixa de e-mail nem importa anexo.
 */

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

async function loadRequests(session: PortalSession, clientId: string, ids: string[]) {
  assertPortalClient(session, clientId);
  const rows = await prisma.clientRequest.findMany({
    where: { id: { in: ids }, clientId, organizationId: session.user.organizationId, status: { not: "RASCUNHO" } },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  if (rows.length !== new Set(ids).size) throw new ForbiddenError("Pendência não encontrada para esta empresa.");
  return rows;
}

/** A rodada é o número de envios de respostas já feitos para a pendência, mais um. */
async function roundOf(requestId: string) {
  return (await prisma.clientReturnItem.count({ where: { requestId, ret: { kind: "RESPOSTAS" } } })) + 1;
}

/** Salva rascunho de uma resposta (some se o cliente sair da página, por isso fica no servidor). */
export async function saveAnswerDraft(session: PortalSession, clientId: string, input: { requestId: string; questionId: string; body: string }) {
  const [req] = await loadRequests(session, clientId, [input.requestId]);
  if (!req) throw new NotFoundError("Pendência não encontrada.");
  if (!CLIENT_CAN_ANSWER.includes(req.status as RequestStatus)) throw new ValidationError("Esta pendência não aceita respostas agora.");
  const q = req.questions.find((x) => x.id === input.questionId);
  if (!q) throw new NotFoundError("Pergunta não encontrada.");
  let body = clean(input.body, 4000);
  if (q.type === "YES_NO") {
    body = body.toUpperCase();
    if (body && body !== "SIM" && body !== "NAO") throw new ValidationError("Responda Sim ou Não.");
  }
  const round = await roundOf(req.id);
  const existing = await prisma.clientRequestAnswer.findUnique({ where: { questionId_round: { questionId: q.id, round } } });
  if (existing?.status === "ENVIADA") throw new ValidationError("Esta resposta já foi enviada.");
  await prisma.clientRequestAnswer.upsert({
    where: { questionId_round: { questionId: q.id, round } },
    create: { organizationId: session.user.organizationId, requestId: req.id, questionId: q.id, round, body, portalUserId: session.user.id, userName: session.user.name },
    update: { body, portalUserId: session.user.id, userName: session.user.name },
  });
}

/**
 * Envio em lote. Cada pendência marcada precisa estar com as perguntas obrigatórias visíveis respondidas.
 * Pendências completas vão para "Em análise pela Rosan"; o envio inteiro é recusado se faltar algo nas marcadas,
 * e as outras pendências ficam como estão, com os rascunhos preservados.
 */
export async function submitAnswers(session: PortalSession, clientId: string, requestIds: string[]) {
  const ids = [...new Set(requestIds)];
  if (!ids.length) throw new ValidationError("Selecione ao menos uma pendência para enviar.");
  const reqs = await loadRequests(session, clientId, ids);
  const plan: Array<{ id: string; code: string; title: string; round: number; answers: Array<{ questionId: string; body: string }> }> = [];
  const problems: string[] = [];
  for (const r of reqs) {
    if (!CLIENT_CAN_ANSWER.includes(r.status as RequestStatus)) { problems.push(`${r.code}: não aceita respostas agora.`); continue; }
    const round = await roundOf(r.id);
    const drafts = await prisma.clientRequestAnswer.findMany({ where: { requestId: r.id, round, status: "RASCUNHO" } });
    const map = new Map(drafts.map((d) => [d.questionId, d.body]));
    const miss = missingRequired(r.questions, map);
    if (miss.length) { problems.push(`${r.code}: falta responder "${miss[0]!.label}"${miss.length > 1 ? ` e mais ${miss.length - 1}` : ""}.`); continue; }
    const visible = new Set(r.questions.filter((q) => !q.parentId || (map.get(q.parentId) ?? "").toUpperCase() === "SIM").map((q) => q.id));
    plan.push({ id: r.id, code: r.code, title: r.title, round, answers: drafts.filter((d) => visible.has(d.questionId) && d.body.trim()).map((d) => ({ questionId: d.questionId, body: d.body })) });
  }
  if (problems.length) throw new ValidationError(`Revise antes de enviar: ${problems.join(" ")}`);
  const now = new Date();
  const ret = await prisma.$transaction(async (tx) => {
    const created = await tx.clientReturn.create({ data: { organizationId: session.user.organizationId, clientId, kind: "RESPOSTAS", portalUserId: session.user.id, userName: session.user.name } });
    for (const p of plan) {
      await tx.clientRequestAnswer.updateMany({ where: { requestId: p.id, round: p.round, status: "RASCUNHO", questionId: { in: p.answers.map((a) => a.questionId) } }, data: { status: "ENVIADA", sentAt: now, returnId: created.id, portalUserId: session.user.id, userName: session.user.name } });
      await tx.clientRequestAnswer.deleteMany({ where: { requestId: p.id, round: p.round, status: "RASCUNHO" } });
      await tx.clientReturnItem.create({ data: { returnId: created.id, requestId: p.id, label: `${p.code} — ${p.title}` } });
      await tx.clientRequest.update({ where: { id: p.id }, data: { status: "EM_ANALISE", concludedAt: null } });
      await tx.clientRequestEvent.create({ data: { requestId: p.id, organizationId: session.user.organizationId, kind: "RESPOSTA", authorType: "CLIENTE", authorName: session.user.name, body: "Respostas enviadas pelo portal.", toStatus: "EM_ANALISE", visibleToClient: true } });
    }
    return created;
  });
  return { returnId: ret.id, sent: plan.length };
}

/** O cliente avisa que mandou os documentos por e-mail. Não conclui nada e não confere anexo. */
export async function informDocuments(session: PortalSession, clientId: string, requestIds: string[]) {
  const ids = [...new Set(requestIds)];
  if (!ids.length) throw new ValidationError("Selecione ao menos um documento.");
  const reqs = await loadRequests(session, clientId, ids);
  for (const r of reqs) {
    if (!CLIENT_CAN_ANSWER.includes(r.status as RequestStatus)) throw new ValidationError(`${r.code}: não está aguardando envio.`);
    const askedByAnswer = r.kind === "VALOR" && (await prisma.clientRequestAnswer.count({ where: { requestId: r.id, status: "ENVIADA", question: { docOnYes: true }, body: "SIM" } })) > 0;
    if (r.kind !== "DOCUMENTO" && !askedByAnswer) throw new ValidationError(`${r.code}: não pede documento.`);
  }
  const ret = await prisma.$transaction(async (tx) => {
    const created = await tx.clientReturn.create({ data: { organizationId: session.user.organizationId, clientId, kind: "DOCUMENTOS", portalUserId: session.user.id, userName: session.user.name } });
    for (const r of reqs) {
      await tx.clientReturnItem.create({ data: { returnId: created.id, requestId: r.id, label: `${r.code} — ${r.title}` } });
      await tx.clientRequest.update({ where: { id: r.id }, data: { status: "CLIENTE_INFORMOU_ENVIO" } });
      await tx.clientRequestEvent.create({ data: { requestId: r.id, organizationId: session.user.organizationId, kind: "DOCUMENTO_INFORMADO", authorType: "CLIENTE", authorName: session.user.name, body: "Cliente informou envio dos documentos por e-mail.", toStatus: "CLIENTE_INFORMOU_ENVIO", visibleToClient: true } });
    }
    return created;
  });
  return { returnId: ret.id, informed: reqs.length };
}

/** Retornos que a Rosan ainda precisa conferir: lista exata de pendências e o que o cliente fez. */
export async function pendingReturns(actor: Actor, clientId?: string) {
  assertCan(actor, "clients.manage");
  if (clientId) await assertClientAccess(actor, clientId);
  const scope = clientId ? { clientId } : { client: { is: clientScope(actor) } };
  const rows = await prisma.clientReturn.findMany({
    where: { organizationId: actor.organizationId, ...scope },
    orderBy: { createdAt: "desc" }, take: 300,
    include: { client: { select: { id: true, tradeName: true } }, items: true },
  });
  const reqs = await prisma.clientRequest.findMany({ where: { id: { in: rows.flatMap((r) => r.items.map((i) => i.requestId)) } }, select: { id: true, code: true, title: true, status: true } });
  const byId = new Map(reqs.map((r) => [r.id, r]));
  return rows
    .map((r) => ({
      id: r.id, kind: r.kind as "RESPOSTAS" | "DOCUMENTOS", userName: r.userName, createdAt: r.createdAt, seen: !!r.seenAt, client: r.client,
      items: r.items.flatMap((i) => {
        const q = byId.get(i.requestId);
        return q ? [{ requestId: q.id, code: q.code, title: q.title, status: q.status, statusLabel: REQUEST_STATUS[q.status as RequestStatus] ?? q.status, open: q.status === "EM_ANALISE" || q.status === "CLIENTE_INFORMOU_ENVIO" }] : [];
      }),
    }))
    .filter((r) => r.items.some((i) => i.open));
}

export async function markReturnSeen(actor: Actor, returnId: string) {
  assertCan(actor, "clients.manage");
  const r = await prisma.clientReturn.findFirst({ where: { id: returnId, organizationId: actor.organizationId } });
  if (!r) throw new NotFoundError("Retorno não encontrado.");
  await assertClientAccess(actor, r.clientId);
  if (!r.seenAt) await prisma.clientReturn.update({ where: { id: returnId }, data: { seenAt: new Date() } });
}

/** Respostas de uma pendência, agrupadas por rodada, para a conferência. */
export async function requestAnswers(actor: Actor, requestId: string) {
  assertCan(actor, "clients.manage");
  const r = await prisma.clientRequest.findFirst({ where: { id: requestId, organizationId: actor.organizationId }, include: { questions: { orderBy: { position: "asc" }, include: { answers: { where: { status: "ENVIADA" }, orderBy: { round: "asc" } } } } } });
  if (!r) throw new NotFoundError("Pendência não encontrada.");
  await assertClientAccess(actor, r.clientId);
  return r.questions.map((q) => ({ id: q.id, label: q.label, type: q.type, answers: q.answers.map((a) => ({ round: a.round, body: a.body, userName: a.userName, sentAt: a.sentAt })) }));
}
