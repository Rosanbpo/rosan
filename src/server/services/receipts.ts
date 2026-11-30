import { isCompetenceMonth, shiftMonth } from "@/domain/closing";
import { instantToLocalDate, isValidLocalDate, localDateToDbDate } from "@/domain/dates";
import { ForbiddenError, NotFoundError, ValidationError, assertCan, can, type Actor } from "@/domain/permissions";
import { APP_TIMEZONE } from "../config";
import { prisma } from "../db";
import { assertClientAccess, clientScope } from "./access";
import { recordAudit } from "./audit";
import { RECEIVABLES_START, dueDateOf, dueMonths } from "@/domain/receivables";

export type ReceiptStatus = "RECEBIDO" | "PARCIAL" | "ABERTO" | "SEM_VALOR";

export interface ReceiptMonth {
  invoiceUrl: string | null;
  competence: string;
  expected: number | null;
  received: number;
  status: ReceiptStatus;
  /** Venceu (já passou o dia de vencimento) e ainda não foi recebido por inteiro. */
  overdue: boolean;
  receipts: { id: string; amount: number; receivedOn: string; method: string | null; note: string | null; by: string | null }[];
}

const num = (d: { toNumber(): number } | null | undefined) => (d ? d.toNumber() : 0);

export function receiptStatus(expected: number | null, received: number): ReceiptStatus {
  if (!expected || expected <= 0) return received > 0 ? "RECEBIDO" : "SEM_VALOR";
  if (received >= expected - 0.005) return "RECEBIDO";
  return received > 0 ? "PARCIAL" : "ABERTO";
}

/** Últimos meses (do mais novo ao mais antigo) com o valor contratado, o recebido e as baixas. */
export async function receiptsOverview(actor: Actor, clientId: string, months = 6) {
  assertCan(actor, "finance.view");
  await assertClientAccess(actor, clientId);
  return receiptsCore(actor.organizationId, clientId, months);
}

/** Cálculo compartilhado pela Central e pelo portal. Quem chama já validou o acesso ao cliente. */
export async function receiptsCore(organizationId: string, clientId: string, months = 6) {
  const actor = { organizationId };
  const client = await prisma.client.findFirst({ where: { id: clientId, organizationId: actor.organizationId }, select: { monthlyFee: true, billingDay: true, billingDay2: true } });
  if (!client) throw new NotFoundError("Cliente não encontrado.");
  const todayStr = instantToLocalDate(new Date(), APP_TIMEZONE);
  const current = todayStr.slice(0, 7);
  const list = Array.from({ length: months }, (_, i) => shiftMonth(current, -i));
  const rows = await prisma.clientReceipt.findMany({
    where: { organizationId: actor.organizationId, clientId, competence: { in: list } },
    orderBy: [{ receivedOn: "asc" }, { createdAt: "asc" }],
    include: { createdBy: { select: { name: true } } },
  });
  const expected = client.monthlyFee ? client.monthlyFee.toNumber() : null;
  const links = await invoiceLinks(organizationId, clientId, list);
  const out: ReceiptMonth[] = list.map((competence) => {
    const receipts = rows
      .filter((r) => r.competence === competence)
      .map((r) => ({ id: r.id, amount: num(r.amount), receivedOn: r.receivedOn.toISOString().slice(0, 10), method: r.method, note: r.note, by: r.createdBy?.name ?? null }));
    const received = Math.round(receipts.reduce((a, r) => a + r.amount, 0) * 100) / 100;
    const status = receiptStatus(expected, received);
    const overdue = !!expected && competence >= RECEIVABLES_START && status !== "RECEBIDO" && todayStr > dueDateOf(competence, client.billingDay, client.billingDay2);
    return { competence, expected, received, status, overdue, receipts, invoiceUrl: links.get(competence) ?? null };
  });
  return { months: out, monthlyFee: expected, billingDay: client.billingDay, billingDay2: client.billingDay2, current };
}

export interface ReceiptInput {
  competence: string;
  amount: number;
  receivedOn: string;
  method?: string | null;
  note?: string | null;
}

export async function registerReceipt(actor: Actor, clientId: string, input: ReceiptInput) {
  assertCan(actor, "finance.view");
  await assertClientAccess(actor, clientId);
  if (!isCompetenceMonth(input.competence)) throw new ValidationError("Competência inválida.");
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new ValidationError("Informe o valor recebido.");
  if (input.amount > 10_000_000) throw new ValidationError("Valor fora do esperado.");
  if (!isValidLocalDate(input.receivedOn)) throw new ValidationError("Data do recebimento inválida.");
  const today = instantToLocalDate(new Date(), APP_TIMEZONE);
  if (input.receivedOn > today) throw new ValidationError("A data do recebimento não pode ser no futuro.");
  const amount = Math.round(input.amount * 100) / 100;
  return prisma.$transaction(async (tx) => {
    const row = await tx.clientReceipt.create({
      data: {
        organizationId: actor.organizationId,
        clientId,
        competence: input.competence,
        amount,
        receivedOn: localDateToDbDate(input.receivedOn),
        method: input.method?.trim().slice(0, 60) || null,
        note: input.note?.trim().slice(0, 300) || null,
        createdById: actor.userId,
      },
    });
    await recordAudit(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      entityType: "Client",
      entityId: clientId,
      clientId,
      action: "receipt.registered",
      summary: `Baixa de recebimento de ${input.competence}: R$ ${amount.toFixed(2).replace(".", ",")}`,
    });
    return row;
  });
}

export async function removeReceipt(actor: Actor, receiptId: string) {
  assertCan(actor, "finance.view");
  const row = await prisma.clientReceipt.findFirst({ where: { id: receiptId, organizationId: actor.organizationId } });
  if (!row) throw new NotFoundError("Baixa não encontrada.");
  await assertClientAccess(actor, row.clientId);
  await prisma.$transaction(async (tx) => {
    await tx.clientReceipt.delete({ where: { id: receiptId } });
    await recordAudit(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      entityType: "Client",
      entityId: row.clientId,
      clientId: row.clientId,
      action: "receipt.removed",
      summary: `Baixa de recebimento de ${row.competence} desfeita: R$ ${row.amount.toNumber().toFixed(2).replace(".", ",")}`,
    });
  });
  return { clientId: row.clientId };
}

/** Total recebido no intervalo [from, to) de datas (AAAA-MM-DD), só dos clientes que o usuário enxerga. */
export async function receivedBetween(actor: Actor, from: string, to: string) {
  if (!can(actor, "finance.view")) throw new ForbiddenError();
  const agg = await prisma.clientReceipt.aggregate({
    where: { organizationId: actor.organizationId, receivedOn: { gte: localDateToDbDate(from), lt: localDateToDbDate(to) }, client: clientScope(actor) },
    _sum: { amount: true },
  });
  return num(agg._sum.amount);
}

export interface OverdueClient { clientId: string; name: string; months: string[]; amount: number }

/** Meses vencidos sem baixa (ou com baixa parcial), por cliente ativo de BPO com mensalidade definida. */
export async function overdueReceivables(actor: Actor) {
  if (!can(actor, "finance.view")) throw new ForbiddenError();
  const today = instantToLocalDate(new Date(), APP_TIMEZONE);
  const clients = await prisma.client.findMany({
    where: { ...clientScope(actor), archivedAt: null, status: "ATIVO", serviceLines: { has: "BPO_FINANCEIRO" }, monthlyFee: { gt: 0 } },
    select: { id: true, tradeName: true, monthlyFee: true, billingDay: true, billingDay2: true, startDate: true, createdAt: true },
  });
  const first = shiftMonth(today.slice(0, 7), -5);
  const receipts = await prisma.clientReceipt.groupBy({
    by: ["clientId", "competence"],
    where: { organizationId: actor.organizationId, competence: { gte: first }, clientId: { in: clients.map((c) => c.id) } },
    _sum: { amount: true },
  });
  const got = new Map(receipts.map((r) => [`${r.clientId}|${r.competence}`, num(r._sum.amount)]));
  const rows: OverdueClient[] = [];
  for (const c of clients) {
    const fee = c.monthlyFee!.toNumber();
    const start = instantToLocalDate(c.startDate ?? c.createdAt, APP_TIMEZONE).slice(0, 7);
    let amount = 0;
    const months: string[] = [];
    for (const comp of dueMonths(today, start, c.billingDay, c.billingDay2, 6)) {
      const rest = Math.round((fee - (got.get(`${c.id}|${comp}`) ?? 0)) * 100) / 100;
      if (rest > 0.005) {
        amount += rest;
        months.push(comp);
      }
    }
    if (months.length) rows.push({ clientId: c.id, name: c.tradeName, months, amount: Math.round(amount * 100) / 100 });
  }
  rows.sort((a, b) => b.amount - a.amount);
  return { rows, total: Math.round(rows.reduce((a, r) => a + r.amount, 0) * 100) / 100 };
}

/* ---------------------------------------------------------------- Link da fatura (Conta Azul) */

/** Aceita só endereços https. O link vai para o cliente no portal, então nada de javascript: ou http. */
export function parseInvoiceUrl(raw: string): string {
  const v = raw.trim();
  if (v.length > 1000) throw new ValidationError("Link muito longo.");
  let u: URL;
  try { u = new URL(v); } catch { throw new ValidationError("Informe um link válido (começando com https://)."); }
  if (u.protocol !== "https:") throw new ValidationError("O link da fatura precisa começar com https://.");
  return u.toString();
}

/** Salva (ou limpa, se vazio) o link da fatura de uma competência. */
export async function setInvoiceLink(actor: Actor, clientId: string, competence: string, rawUrl: string) {
  assertCan(actor, "finance.view");
  await assertClientAccess(actor, clientId);
  if (!isCompetenceMonth(competence)) throw new ValidationError("Competência inválida.");
  const where = { clientId_competence: { clientId, competence } };
  if (!rawUrl.trim()) {
    await prisma.clientInvoiceLink.deleteMany({ where: { organizationId: actor.organizationId, clientId, competence } });
    return null;
  }
  const url = parseInvoiceUrl(rawUrl);
  const row = await prisma.clientInvoiceLink.upsert({ where, create: { organizationId: actor.organizationId, clientId, competence, url, createdById: actor.userId }, update: { url } });
  return row;
}

export async function invoiceLinks(organizationId: string, clientId: string, competences: string[]) {
  const rows = await prisma.clientInvoiceLink.findMany({ where: { organizationId, clientId, competence: { in: competences } }, select: { competence: true, url: true } });
  return new Map(rows.map((r) => [r.competence, r.url]));
}
