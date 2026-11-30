import { REQUEST_STATUS, OPEN_STATUSES, competenceLabel, type RequestStatus } from "@/domain/client-requests";
import { instantToLocalDate } from "@/domain/dates";
import { dueDateOf } from "@/domain/receivables";
import { ForbiddenError, assertCan, type Actor } from "@/domain/permissions";
import { APP_TIMEZONE } from "../config";
import { prisma } from "../db";
import { assertClientAccess } from "./access";
import { portalClosings, portalReports } from "./client-reports";
import { portalRequests } from "./client-requests";
import { assertPortalClient, type PortalSession } from "./portal-auth";
import { receiptsCore } from "./receipts";

/**
 * Tudo o que o portal mostra passa por aqui, sempre a partir de uma PortalSession.
 * A prévia da gestora usa a mesma função com uma sessão somente-leitura do cliente, por isso é fiel.
 */

export type PaymentSituation = "EM_DIA" | "AGUARDANDO_PAGAMENTO" | "EM_ATRASO" | "PAGAMENTO_CONFIRMADO" | "SEM_MENSALIDADE";
export const PAYMENT_LABEL: Record<PaymentSituation, string> = {
  EM_DIA: "Em dia", AGUARDANDO_PAGAMENTO: "Aguardando pagamento", EM_ATRASO: "Em atraso", PAGAMENTO_CONFIRMADO: "Pago", SEM_MENSALIDADE: "Mensalidade não informada",
};

export async function portalFinance(session: PortalSession, clientId: string) {
  assertPortalClient(session, clientId);
  const r = await receiptsCore(session.user.organizationId, clientId, 6);
  const todayStr = instantToLocalDate(new Date(), APP_TIMEZONE);
  const current = r.months.find((m) => m.competence === r.current) ?? r.months[0];
  const history = r.months.map((m) => ({
    competence: m.competence, invoiceUrl: m.invoiceUrl, expected: m.expected, received: m.received, status: m.status, overdue: m.overdue,
    dueOn: m.expected ? dueDateOf(m.competence, r.billingDay, r.billingDay2) : null,
    paidOn: m.receipts.length ? m.receipts[m.receipts.length - 1]!.receivedOn : null,
  }));
  let situation: PaymentSituation = "EM_DIA";
  if (!r.monthlyFee) situation = "SEM_MENSALIDADE";
  else if (history.some((h) => h.overdue)) situation = "EM_ATRASO";
  else if (current && current.status === "RECEBIDO") situation = "PAGAMENTO_CONFIRMADO";
  else if (current && current.status !== "SEM_VALOR") situation = "AGUARDANDO_PAGAMENTO";
  const nextDue = r.monthlyFee && current && current.status !== "RECEBIDO" ? dueDateOf(current.competence, r.billingDay, r.billingDay2) : null;
  return { monthlyFee: r.monthlyFee, billingDay: r.billingDay, situation, currentInvoiceUrl: current?.invoiceUrl ?? null, nextDue: nextDue && nextDue >= todayStr ? nextDue : nextDue, history };
}

export type FeedItem = { at: Date; title: string; detail?: string; href: string; type: string };

/** Histórico e notificações do cliente: só o que foi publicado ou respondido para ele. */
export async function portalFeed(session: PortalSession, clientId: string, take = 40): Promise<FeedItem[]> {
  assertPortalClient(session, clientId);
  const [reqs, reports, closings, fin] = await Promise.all([portalRequests(session, clientId), portalReports(session, clientId), portalClosings(session, clientId), portalFinance(session, clientId)]);
  const items: FeedItem[] = [];
  for (const r of reqs) {
    for (const e of r.events) {
      const title = e.kind === "PUBLICADA" ? "Nova pendência" : e.kind === "STATUS" ? `Pendência: ${REQUEST_STATUS[e.toStatus as RequestStatus] ?? "atualizada"}` : e.kind === "EDITADA" ? "Pendência atualizada" : null;
      if (!title) continue;
      items.push({ at: e.createdAt, title: `${title} — ${r.title}`, detail: e.kind === "PUBLICADA" ? undefined : e.body ?? undefined, href: "/pendencias", type: "Pendências" });
    }
  }
  for (const r of reports) items.push({ at: r.publishedAt ?? r.createdAt, title: `Novo relatório — ${r.title}`, href: "/relatorios", type: "Relatórios" });
  for (const c of closings) items.push({ at: c.publishedAt, title: `Fechamento de ${competenceLabel(c.competence)} disponível`, href: "/dashboard", type: "Fechamentos" });
  for (const h of fin.history) if (h.status === "RECEBIDO" && h.paidOn) items.push({ at: new Date(`${h.paidOn}T12:00:00-03:00`), title: `Pagamento registrado — ${competenceLabel(h.competence)}`, href: "/mensalidades", type: "Mensalidade" });
  const todayStr = instantToLocalDate(new Date(), APP_TIMEZONE);
  for (const h of fin.history) {
    if (h.status === "RECEBIDO" || h.status === "SEM_VALOR" || !h.dueOn) continue;
    const days = (new Date(`${h.dueOn}T00:00:00Z`).getTime() - new Date(`${todayStr}T00:00:00Z`).getTime()) / 86400000;
    if (days >= 0 && days <= 5) items.push({ at: new Date(`${todayStr}T12:00:00-03:00`), title: `Mensalidade de ${competenceLabel(h.competence)} vence em ${h.dueOn.slice(8, 10)}/${h.dueOn.slice(5, 7)}`, href: "/mensalidades", type: "Mensalidade" });
  }
  const meetEvents = await prisma.clientMeetingEvent.findMany({ where: { organizationId: session.user.organizationId, kind: { in: ["CRIADA", "REAGENDADA", "CANCELADA"] }, meeting: { clientId } }, include: { meeting: { select: { title: true } } }, orderBy: { createdAt: "desc" }, take: 30 });
  for (const e of meetEvents) items.push({ at: e.createdAt, title: `${e.kind === "CRIADA" ? "Reunião agendada" : e.kind === "REAGENDADA" ? "Reunião alterada" : "Reunião cancelada"} — ${e.meeting.title}`, href: "/reunioes", type: "Reuniões" });
  const shared = await prisma.clientAgreement.findMany({ where: { organizationId: session.user.organizationId, clientId, sharedAt: { not: null } }, select: { minuteId: true, sharedAt: true } });
  const byMinute = new Map<string, Date>();
  for (const a of shared) { const cur = byMinute.get(a.minuteId); if (!cur || a.sharedAt! > cur) byMinute.set(a.minuteId, a.sharedAt!); }
  if (byMinute.size > 0) {
    const mins = await prisma.clientMinute.findMany({ where: { id: { in: [...byMinute.keys()] } }, select: { id: true, title: true } });
    for (const m of mins) items.push({ at: byMinute.get(m.id)!, title: `Novos compromissos publicados — ${m.title}`, href: "/compromissos", type: "Compromissos" });
  }
  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, take);
}

export async function portalHome(session: PortalSession, clientId: string) {
  assertPortalClient(session, clientId);
  const client = await prisma.client.findFirst({ where: { id: clientId, organizationId: session.user.organizationId }, select: { tradeName: true, legalName: true, status: true, logo: { select: { clientId: true } } } });
  if (!client) throw new ForbiddenError("Você não tem acesso a esta empresa.");
  const [requests, reports, closings, finance, feed] = await Promise.all([portalRequests(session, clientId), portalReports(session, clientId), portalClosings(session, clientId), portalFinance(session, clientId), portalFeed(session, clientId, 5)]);
  const open = requests.filter((r) => OPEN_STATUSES.includes(r.status as RequestStatus));
  const needsAnswer = requests.filter((r) => r.status === "PUBLICADA");
  const inAnalysis = requests.filter((r) => r.status === "EM_ANALISE");
  return { client, openCount: open.length, needsAnswer, inAnalysis, recent: requests.slice(0, 4), lastClosing: closings[0] ?? null, latestReports: reports.slice(0, 3), reportCount: reports.length, finance, feed };
}

export const ATTENDANCE_LABEL: Record<string, string> = { IMPLANTACAO: "Em implantação", ATIVO: "Atendimento ativo", PAUSADO: "Atendimento pausado", ENCERRADO: "Atendimento encerrado" };
export { REQUEST_STATUS };

/**
 * Sessão de prévia: espelha o que o cliente enxerga, apenas para conferência.
 * Não pertence a nenhum usuário do portal. O portal é só de consulta, então a prévia não tem nenhuma ação.
 */
export const PREVIEW_USER_ID = "preview";
export async function previewSession(actor: Actor, clientId: string): Promise<PortalSession> {
  assertCan(actor, "clients.manage");
  await assertClientAccess(actor, clientId);
  const c = await prisma.client.findFirst({ where: { id: clientId, organizationId: actor.organizationId }, select: { id: true, tradeName: true } });
  if (!c) throw new ForbiddenError("Cliente não encontrado.");
  return { user: { id: PREVIEW_USER_ID, name: "Pré-visualização", email: "", organizationId: actor.organizationId }, clients: [{ id: c.id, name: c.tradeName }] };
}
