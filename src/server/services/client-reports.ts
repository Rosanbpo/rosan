import { MAX_REPORT_BYTES, REPORT_MIMES, REPORT_TYPE, competenceLabel, type ReportType } from "@/domain/client-requests";
import { isCompetenceMonth } from "@/domain/closing";
import { NotFoundError, ValidationError, assertCan, type Actor } from "@/domain/permissions";
import { prisma } from "../db";
import { tplClosingPublished, tplReportPublished } from "../notify-templates";
import { assertClientAccess } from "./access";
import { notifyClient } from "./notify";
import { assertPortalClient, type PortalSession } from "./portal-auth";

const META = { id: true, competence: true, type: true, title: true, description: true, fileName: true, contentType: true, size: true, status: true, publishedAt: true, createdAt: true } as const;

/** Anexa um relatório como RASCUNHO. Nada aparece no portal nem gera e-mail até publicar. */
export async function addReport(actor: Actor, clientId: string, input: { competence: string; type: string; title?: string; description?: string; fileName: string; contentType: string; data: Buffer }) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  if (!isCompetenceMonth(input.competence)) throw new ValidationError("Informe a competência (mês).");
  if (!(input.type in REPORT_TYPE)) throw new ValidationError("Escolha o tipo do relatório.");
  if (input.data.length === 0) throw new ValidationError("Selecione o arquivo do relatório.");
  if (input.data.length > MAX_REPORT_BYTES) throw new ValidationError("O arquivo passa de 8 MB. Reduza o arquivo ou envie por e-mail.");
  if (!REPORT_MIMES.includes(input.contentType)) throw new ValidationError("Formato não aceito. Use PDF, Excel, CSV, Word ou imagem.");
  const fileName = input.fileName.replace(/[^\w.\- ()À-ÿ]/g, "_").slice(0, 120) || "relatorio";
  const title = input.title?.trim().slice(0, 120) || `${REPORT_TYPE[input.type as ReportType]} — ${competenceLabel(input.competence)}`;
  return prisma.clientReport.create({ data: { organizationId: actor.organizationId, clientId, competence: input.competence, type: input.type, title, description: input.description?.trim().slice(0, 300) || null, fileName, contentType: input.contentType, size: input.data.length, data: new Uint8Array(input.data), createdById: actor.userId }, select: META });
}

export async function listClientReports(actor: Actor, clientId: string) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  return prisma.clientReport.findMany({ where: { organizationId: actor.organizationId, clientId }, orderBy: [{ competence: "desc" }, { createdAt: "desc" }], select: META });
}

/** Publica os relatórios informados (ou todos os rascunhos). Um único e-mail por usuário do portal. */
export async function publishReports(actor: Actor, clientId: string, opts: { ids?: string[]; baseUrl: string }) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  const client = await prisma.client.findFirst({ where: { id: clientId, organizationId: actor.organizationId }, select: { tradeName: true } });
  if (!client) throw new NotFoundError("Cliente não encontrado.");
  const drafts = await prisma.clientReport.findMany({ where: { organizationId: actor.organizationId, clientId, status: "RASCUNHO", ...(opts.ids ? { id: { in: opts.ids } } : {}) }, select: { id: true } });
  if (drafts.length === 0) throw new ValidationError("Não há relatórios em rascunho para publicar.");
  const batch = `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const claimed = await prisma.clientReport.updateMany({ where: { id: { in: drafts.map((d) => d.id) }, status: "RASCUNHO" }, data: { status: "PUBLICADO", publishedAt: new Date() } });
  if (claimed.count === 0) throw new ValidationError("Estes relatórios já foram publicados.");
  await prisma.auditEvent.create({ data: { organizationId: actor.organizationId, actorId: actor.userId, entityType: "Client", entityId: clientId, clientId, action: "reports.published", summary: `${claimed.count} relatório(s) publicado(s) no portal.` } });
  const n = await notifyClient({ organizationId: actor.organizationId, clientId, kind: "REPORT_PUBLISHED", dedupeBase: `reports:${batch}`, render: (u) => tplReportPublished(u.name, client.tradeName, claimed.count, `${opts.baseUrl}/relatorios`) });
  return { published: claimed.count, recipients: n.recipients };
}

/** Retira do portal sem apagar o arquivo. */
export async function withdrawReport(actor: Actor, id: string) {
  assertCan(actor, "clients.manage");
  const r = await prisma.clientReport.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!r) throw new NotFoundError("Relatório não encontrado.");
  await assertClientAccess(actor, r.clientId);
  await prisma.clientReport.update({ where: { id }, data: { status: "RETIRADO" } });
}

export async function deleteDraftReport(actor: Actor, id: string) {
  assertCan(actor, "clients.manage");
  const r = await prisma.clientReport.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!r) throw new NotFoundError("Relatório não encontrado.");
  await assertClientAccess(actor, r.clientId);
  if (r.status !== "RASCUNHO") throw new ValidationError("Só rascunhos podem ser excluídos. Use “Retirar do portal”.");
  await prisma.clientReport.delete({ where: { id } });
}

/** Arquivo para a Central (gestora com acesso ao cliente). */
export async function reportFileForStaff(actor: Actor, id: string) {
  assertCan(actor, "clients.manage");
  const r = await prisma.clientReport.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!r) throw new NotFoundError("Relatório não encontrado.");
  await assertClientAccess(actor, r.clientId);
  return r;
}

/* ------------------------------------------------------------------ Portal */

export async function portalReports(session: PortalSession, clientId: string) {
  assertPortalClient(session, clientId);
  return prisma.clientReport.findMany({ where: { organizationId: session.user.organizationId, clientId, status: "PUBLICADO" }, orderBy: [{ competence: "desc" }, { publishedAt: "desc" }], select: META });
}

/** Arquivo para o cliente: só relatório PUBLICADO de uma empresa que ele pode ver. */
export async function portalReportFile(session: PortalSession, id: string) {
  const r = await prisma.clientReport.findFirst({ where: { id, organizationId: session.user.organizationId, status: "PUBLICADO" } });
  if (!r) throw new NotFoundError("Relatório não encontrado.");
  assertPortalClient(session, r.clientId);
  return r;
}

/* -------------------------------------------------------------- Fechamento */

/** Disponibiliza o fechamento da competência. Não apaga nem substitui competências anteriores. */
export async function publishClosing(actor: Actor, clientId: string, competence: string, opts: { baseUrl: string; note?: string }) {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  if (!isCompetenceMonth(competence)) throw new ValidationError("Competência inválida.");
  const client = await prisma.client.findFirst({ where: { id: clientId, organizationId: actor.organizationId }, select: { tradeName: true } });
  if (!client) throw new NotFoundError("Cliente não encontrado.");
  const exists = await prisma.clientPublishedClosing.findUnique({ where: { clientId_competence: { clientId, competence } } });
  if (exists) throw new ValidationError("Este fechamento já foi disponibilizado.");
  const row = await prisma.clientPublishedClosing.create({ data: { organizationId: actor.organizationId, clientId, competence, publishedById: actor.userId, note: opts.note?.trim().slice(0, 300) || null } });
  await prisma.auditEvent.create({ data: { organizationId: actor.organizationId, actorId: actor.userId, entityType: "Client", entityId: clientId, clientId, action: "closing.published", summary: `Fechamento de ${competence} disponibilizado no portal.` } });
  const n = await notifyClient({ organizationId: actor.organizationId, clientId, kind: "CLOSING_PUBLISHED", dedupeBase: `closing:${clientId}:${competence}`, render: (u) => tplClosingPublished(u.name, client.tradeName, competenceLabel(competence), `${opts.baseUrl}/dashboard`) });
  return { row, recipients: n.recipients };
}

export async function listPublishedClosings(clientId: string, organizationId: string) {
  return prisma.clientPublishedClosing.findMany({ where: { clientId, organizationId }, orderBy: { competence: "desc" } });
}

export async function portalClosings(session: PortalSession, clientId: string) {
  assertPortalClient(session, clientId);
  return listPublishedClosings(clientId, session.user.organizationId);
}
