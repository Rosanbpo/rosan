import { daysInMonth, type LocalDate } from "./dates";

/** Primeira competência acompanhada: antes disso não havia baixa registrada, então não dá para saber o que foi pago. */
export const RECEIVABLES_START = "2026-11";

/** Dia de vencimento que fecha a competência: o último vencimento do mês (limitado aos dias do mês). */
export function dueDateOf(competence: string, billingDay: number | null, billingDay2: number | null): LocalDate {
  const [y, m] = competence.split("-").map(Number) as [number, number];
  const day = Math.min(Math.max(billingDay ?? 10, billingDay2 ?? 0), daysInMonth(y, m));
  return `${competence}-${String(day).padStart(2, "0")}`;
}

/** Competências (AAAA-MM) que já venceram até hoje, da mais antiga à mais nova, a partir do início do contrato. */
export function dueMonths(today: LocalDate, startMonth: string | null, billingDay: number | null, billingDay2: number | null, window = 6): string[] {
  const [y, m] = today.slice(0, 7).split("-").map(Number) as [number, number];
  const out: string[] = [];
  for (let i = window - 1; i >= 0; i--) {
    const t = y * 12 + (m - 1) - i;
    const comp = `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
    if (comp < RECEIVABLES_START || (startMonth && comp < startMonth)) continue;
    if (today > dueDateOf(comp, billingDay, billingDay2)) out.push(comp);
  }
  return out;
}
