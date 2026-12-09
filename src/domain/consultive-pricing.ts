/**
 * Precificação consultiva de um novo cliente (diagnóstico → análise → recomendação).
 * Fórmulas:
 *  hora cobrada     = salário mínimo ÷ 220 × 10
 *  horas do cliente = (conciliação + lançamentos + folha + relatórios) × fator de complexidade
 *  conciliação      = contas × 90 min + linhas de extrato × 11 s
 *  custo real       = horas × custo-hora × (1 + overhead)
 *  mínimo sustentável = custo real ÷ (1 − imposto)
 *  recomendado      = maior entre horas × hora cobrada, piso (0,5 SM), tabela por faturamento e mínimo sustentável
 *  premium          = recomendado + 20%
 */
export const DEFAULT_MINIMUM_WAGE = 1621;
export const TARGET_MARGIN = 0.35;

export type Regime = "MEI" | "SIMPLES" | "PRESUMIDO" | "REAL";
export type Books = "ORGANIZADA" | "PARCIAL" | "DESORGANIZADA";

/** Tempo (em minutos, ou segundos onde indicado) de cada serviço. Tudo pode ser ajustado em Precificação → Custos e tempos. */
export interface TimeTable {
  /** Conciliação: minutos por conta bancária por mês. */
  bankAccountMin: number;
  /** Conciliação: segundos por linha de extrato. */
  statementLineSec: number;
  /** Minutos por pagamento / lançamento. */
  entryMin: number;
  /** Minutos por funcionário na folha. */
  employeeMin: number;
  manualReceivableMin: number;
  invoiceMin: number;
  boletoMin: number;
  /** Minutos por pagamento agendado no banco. */
  schedulingMin: number;
  /** Minutos por cartão de crédito (fatura) por mês. */
  cardMin: number;
  autoBillingMin: number;
  /** Minutos por plataforma ou maquininha. */
  platformMin: number;
  accountingDocsMin: number;
  reportsBasicMin: number;
  reportsFullMin: number;
  meetingOnlineMin: number;
  meetingInPersonMin: number;
  consultingAnalysesMin: number;
  consultingFullMin: number;
  whatsappMin: number;
}
/** Estimativas iniciais da Rosan. Ajuste conforme o seu tempo real. */
export const DEFAULT_TIMES: TimeTable = {
  bankAccountMin: 90, statementLineSec: 11, entryMin: 3, employeeMin: 10,
  manualReceivableMin: 5, invoiceMin: 6, boletoMin: 4, schedulingMin: 3, cardMin: 30, autoBillingMin: 30, platformMin: 60, accountingDocsMin: 30,
  reportsBasicMin: 120, reportsFullMin: 240, meetingOnlineMin: 60, meetingInPersonMin: 120, consultingAnalysesMin: 120, consultingFullMin: 300, whatsappMin: 20,
};
export const TIME_FIELDS: { key: keyof TimeTable; label: string; unit: string }[] = [
  { key: "bankAccountMin", label: "Conciliação por conta bancária", unit: "min/mês" },
  { key: "statementLineSec", label: "Conciliação por linha de extrato", unit: "seg" },
  { key: "entryMin", label: "Pagamento / lançamento", unit: "min" },
  { key: "manualReceivableMin", label: "Cliente que paga manualmente (conferir e cobrar)", unit: "min" },
  { key: "invoiceMin", label: "Nota fiscal emitida", unit: "min" },
  { key: "boletoMin", label: "Boleto emitido", unit: "min" },
  { key: "schedulingMin", label: "Pagamento agendado no banco", unit: "min" },
  { key: "cardMin", label: "Cartão de crédito (fatura)", unit: "min/mês" },
  { key: "autoBillingMin", label: "Cobrança automática (Asaas, Iugu etc.)", unit: "min/mês" },
  { key: "platformMin", label: "Plataforma de vendas ou maquininha", unit: "min/mês" },
  { key: "accountingDocsMin", label: "Documentos para a contabilidade", unit: "min/mês" },
  { key: "employeeMin", label: "Funcionário na folha", unit: "min" },
  { key: "reportsBasicMin", label: "Relatórios básicos (DRE e fluxo de caixa)", unit: "min/mês" },
  { key: "reportsFullMin", label: "Relatórios completos (com indicadores)", unit: "min/mês" },
  { key: "meetingOnlineMin", label: "Reunião mensal online", unit: "min" },
  { key: "meetingInPersonMin", label: "Reunião mensal presencial (com deslocamento)", unit: "min" },
  { key: "consultingAnalysesMin", label: "Consultoria: análises estratégicas", unit: "min/mês" },
  { key: "consultingFullMin", label: "Consultoria: planejamento completo", unit: "min/mês" },
  { key: "whatsappMin", label: "Lembretes de vencimento no WhatsApp", unit: "min/mês" },
];

/** O que o cliente vai receber de serviço, além do volume básico. */
export interface Extra {
  manualReceivables?: number;
  invoices?: number;
  boletos?: number;
  schedulesPayments?: boolean;
  cards?: number;
  autoBilling?: boolean;
  /** 0 = nenhuma, 1 = uma plataforma ou maquininha, 2 = duas ou mais. */
  platforms?: 0 | 1 | 2;
  sendsToAccounting?: boolean;
  reports?: "NONE" | "BASIC" | "FULL";
  meeting?: "NONE" | "ONLINE" | "PRESENCIAL";
  consulting?: "NONE" | "ANALISES" | "COMPLETO";
  whatsapp?: boolean;
  erp?: string;
}

export interface Diagnosis {
  regime: Regime;
  revenue: number;
  bankAccounts: number;
  statementLines: number;
  entries: number;
  employees: number;
  inventory: boolean;
  multiCnpj: boolean;
  cardsAndMarketplaces: boolean;
  books: Books;
  catchUpMonths: number;
  wantsReports: boolean;
  extra?: Extra;
}
export interface PricingAssumptions {
  minimumWage: number;
  /** Custo real da sua hora; se ausente, assume metade da hora cobrada. */
  hourCost: number | null;
  overheadPct: number;
  taxPct: number;
  /** Tempos por serviço; o que faltar usa o padrão. */
  times?: Partial<TimeTable>;
  /** Meta de margem de contribuição (0 a 1). */
  targetMargin?: number;
}

export interface BreakdownRow {
  service: string;
  detail: string;
  minutes: number;
}

export interface Analysis {
  /** Horas por serviço, antes do fator de complexidade. */
  breakdown: BreakdownRow[];
  factor: number;
  minutes: number;
  hours: number;
  complexity: number;
  complexityLabel: "Baixa" | "Média" | "Alta";
  risk: number;
  riskLabel: "Baixo" | "Médio" | "Alto";
  chargedHour: number;
  costHour: number;
  realCost: number;
}
export interface Recommendation {
  floor: number;
  byHours: number;
  byTable: number;
  minimum: number;
  recommended: number;
  premium: number;
  margin: (price: number) => number;
  priceForTargetMargin: number;
}

const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
const up10 = (v: number) => Math.ceil(v / 10) * 10;
const round2 = (v: number) => Math.round(v * 100) / 100;

export function chargedHourRate(minimumWage: number) {
  return round2((minimumWage / 220) * 10);
}

export function analyze(d: Diagnosis, a: PricingAssumptions): Analysis {
  const t: TimeTable = { ...DEFAULT_TIMES, ...(a.times ?? {}) };
  const x = d.extra ?? {};
  const breakdown: BreakdownRow[] = [];
  const add = (service: string, detail: string, minutes: number) => {
    if (minutes > 0) breakdown.push({ service, detail, minutes: Math.round(minutes * 10) / 10 });
  };
  add("Conciliação bancária", `${n(d.bankAccounts)} conta(s) × ${t.bankAccountMin} min + ${n(d.statementLines)} linhas de extrato × ${t.statementLineSec} seg`, n(d.bankAccounts) * t.bankAccountMin + (n(d.statementLines) * t.statementLineSec) / 60);
  add("Pagamentos e lançamentos", `${n(d.entries)} × ${t.entryMin} min`, n(d.entries) * t.entryMin);
  add("Clientes que pagam manualmente", `${n(x.manualReceivables ?? 0)} × ${t.manualReceivableMin} min`, n(x.manualReceivables ?? 0) * t.manualReceivableMin);
  add("Notas fiscais", `${n(x.invoices ?? 0)} × ${t.invoiceMin} min`, n(x.invoices ?? 0) * t.invoiceMin);
  add("Boletos", `${n(x.boletos ?? 0)} × ${t.boletoMin} min`, n(x.boletos ?? 0) * t.boletoMin);
  if (x.schedulesPayments) add("Agendamento no banco", `${n(d.entries)} pagamento(s) × ${t.schedulingMin} min`, n(d.entries) * t.schedulingMin);
  add("Cartões de crédito", `${n(x.cards ?? 0)} × ${t.cardMin} min`, n(x.cards ?? 0) * t.cardMin);
  if (x.autoBilling) add("Cobrança automática", "conciliar os boletos gerados", t.autoBillingMin);
  if (x.platforms) add("Plataformas e maquininhas", `${x.platforms} × ${t.platformMin} min`, x.platforms * t.platformMin);
  if (x.sendsToAccounting) add("Documentos para a contabilidade", "organizar e enviar", t.accountingDocsMin);
  add("Folha de pagamento", `${n(d.employees)} × ${t.employeeMin} min`, n(d.employees) * t.employeeMin);
  const reports = x.reports ?? (d.wantsReports ? "BASIC" : "NONE");
  if (reports === "BASIC") add("Relatórios", "DRE e fluxo de caixa", t.reportsBasicMin);
  if (reports === "FULL") add("Relatórios", "DRE, fluxo, indicadores e análises", t.reportsFullMin);
  if (x.meeting === "ONLINE") add("Reunião mensal", "online", t.meetingOnlineMin);
  if (x.meeting === "PRESENCIAL") add("Reunião mensal", "presencial", t.meetingInPersonMin);
  if (x.consulting === "ANALISES") add("Consultoria", "análises estratégicas mensais", t.consultingAnalysesMin);
  if (x.consulting === "COMPLETO") add("Consultoria", "planejamento completo", t.consultingFullMin);
  if (x.whatsapp) add("Lembretes no WhatsApp", "vencimentos", t.whatsappMin);

  let factor = 1;
  if (d.inventory) factor += 0.1;
  if (d.multiCnpj) factor += 0.15;
  if (d.cardsAndMarketplaces || n(x.cards ?? 0) > 0 || (x.platforms ?? 0) > 0) factor += 0.1;
  if (d.books === "PARCIAL") factor += 0.1;
  if (d.books === "DESORGANIZADA") factor += 0.25;
  if (d.revenue > 200_000) factor += 0.1;
  const base = breakdown.reduce((sum, r) => sum + r.minutes, 0);
  const minutes = Math.round(base * factor);
  const complexity = Math.min(100, Math.round((factor - 1) * 200 + Math.min(40, minutes / 30)));
  const risk = Math.min(
    100,
    ({ MEI: 5, SIMPLES: 15, PRESUMIDO: 30, REAL: 45 } as const)[d.regime] +
      ({ ORGANIZADA: 0, PARCIAL: 15, DESORGANIZADA: 30 } as const)[d.books] +
      Math.min(25, n(d.catchUpMonths) * 5),
  );
  const chargedHour = chargedHourRate(a.minimumWage);
  const costHour = a.hourCost ?? round2(chargedHour * 0.5);
  const hours = minutes / 60;
  return {
    breakdown,
    factor: round2(factor),
    minutes,
    hours: round2(hours),
    complexity,
    complexityLabel: complexity < 35 ? "Baixa" : complexity < 65 ? "Média" : "Alta",
    risk,
    riskLabel: risk < 35 ? "Baixo" : risk < 65 ? "Médio" : "Alto",
    chargedHour,
    costHour,
    realCost: round2(hours * costHour * (1 + a.overheadPct / 100)),
  };
}

/** Piso por faixa de faturamento mensal do cliente, em múltiplos do salário mínimo. */
export function tableFloor(revenue: number, minimumWage: number) {
  const mult = revenue <= 30_000 ? 1 : revenue <= 100_000 ? 1.5 : revenue <= 300_000 ? 2.5 : 4;
  return mult * minimumWage;
}

export function recommend(d: Diagnosis, an: Analysis, a: PricingAssumptions): Recommendation {
  const tax = a.taxPct / 100;
  const floor = 0.5 * a.minimumWage;
  const byHours = an.hours * an.chargedHour;
  const byTable = tableFloor(d.revenue, a.minimumWage);
  const minimum = an.realCost / (1 - tax);
  const recommended = up10(Math.max(byHours, floor, byTable, minimum));
  const margin = (price: number) => (price > 0 ? (price - price * tax - an.realCost) / price : 0);
  return {
    floor: round2(floor),
    byHours: round2(byHours),
    byTable: round2(byTable),
    minimum: up10(minimum),
    recommended,
    premium: up10(recommended * 1.2),
    margin,
    priceForTargetMargin: up10(an.realCost / (1 - tax - (a.targetMargin ?? TARGET_MARGIN))),
  };
}

export interface VolumeCheck {
  baselineUnits: number;
  currentUnits: number;
  growth: number;
  level: "ok" | "atencao" | "reajustar";
  suggestedFee: number | null;
}

/** "Unidades de trabalho" do mês: linhas de extrato (11 s) + lançamentos (3 min), em minutos. */
export function volumeUnits(v: { statementLines: number; entries: number }) {
  return (n(v.statementLines) * 11) / 60 + n(v.entries) * 3;
}

/**
 * Compara a movimentação do mês com a que foi usada na precificação.
 * Cresceu 15% ou mais: atenção. 30% ou mais (ou a recomendação nova passa 10% da mensalidade): reajustar.
 */
export function checkVolume(d: Diagnosis, current: { statementLines: number; entries: number }, a: PricingAssumptions, pricedFee: number | null): VolumeCheck {
  const baselineUnits = volumeUnits(d);
  const currentUnits = volumeUnits(current);
  const growth = baselineUnits > 0 ? currentUnits / baselineUnits - 1 : 0;
  const next = { ...d, statementLines: current.statementLines, entries: current.entries };
  const suggested = recommend(next, analyze(next, a), a).recommended;
  const overFee = pricedFee !== null && pricedFee > 0 && suggested > pricedFee * 1.1;
  const level = growth >= 0.3 || (overFee && growth >= 0.15) ? "reajustar" : growth >= 0.15 ? "atencao" : "ok";
  return { baselineUnits: Math.round(baselineUnits), currentUnits: Math.round(currentUnits), growth, level, suggestedFee: level === "ok" ? null : suggested };
}
