import { instantToLocalDate, localDateToDbDate } from "@/domain/dates";
import { can, type Actor } from "@/domain/permissions";
import { APP_TIMEZONE } from "../config";
import { prisma } from "../db";
import { clientScope } from "./access";
import { receiptsCore } from "./receipts";
import { pendingReturns } from "./portal-answers";

/** Resumo do Portal do Cliente para o início da Central. Só para quem gerencia clientes; respeita a carteira de cada pessoa. */
export async function portalOverview(actor: Actor) {
  if (!can(actor, "clients.manage")) return null;
  const clientWhere = { ...clientScope(actor), archivedAt: null };
  const ids = (await prisma.client.findMany({ where: clientWhere, select: { id: true, tradeName: true, monthlyFee: true } }));
  const clientIds = ids.map((c) => c.id);
  const today = instantToLocalDate(new Date(), APP_TIMEZONE);
  const org = actor.organizationId;
  const [awaiting, analysis, draftReports, draftRequests, remindersDue, activity, failedMails] = await Promise.all([
    prisma.clientRequest.count({ where: { organizationId: org, clientId: { in: clientIds }, status: "PUBLICADA" } }),
    prisma.clientRequest.count({ where: { organizationId: org, clientId: { in: clientIds }, status: { in: ["EM_ANALISE", "CLIENTE_INFORMOU_ENVIO"] } } }),
    prisma.clientReport.count({ where: { organizationId: org, clientId: { in: clientIds }, status: "RASCUNHO" } }),
    prisma.clientRequest.count({ where: { organizationId: org, clientId: { in: clientIds }, status: "RASCUNHO" } }),
    prisma.clientReminder.count({ where: { organizationId: org, clientId: { in: clientIds }, done: false, dueOn: { lte: localDateToDbDate(today) } } }),
    prisma.auditEvent.findMany({ where: { organizationId: org, clientId: { in: clientIds }, action: { in: ["requests.published", "request.status", "reports.published", "closing.published"] } }, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, clientId: true, summary: true, createdAt: true } }),
    prisma.mailOutbox.count({ where: { organizationId: org, status: "FALHOU" } }),
  ]);
  const returns = await pendingReturns(actor);
  const overdueClients: Array<{ id: string; name: string }> = [];
  for (const c of ids.filter((x) => x.monthlyFee)) {
    const r = await receiptsCore(org, c.id, 3);
    if (r.months.some((m) => m.overdue)) overdueClients.push({ id: c.id, name: c.tradeName });
  }
  const names = new Map(ids.map((c) => [c.id, c.tradeName]));
  return { returns, awaiting, analysis, draftReports, draftRequests, remindersDue, overdueClients, failedMails, activity: activity.map((a) => ({ ...a, clientName: a.clientId ? names.get(a.clientId) ?? "" : "" })) };
}
