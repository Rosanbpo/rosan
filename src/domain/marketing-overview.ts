/** Números da visão geral do Marketing, a partir dos conteúdos reais (sem estimativas). */

export interface OverviewItem {
  id: string;
  title: string;
  status: string;
  format: string;
  approved: boolean;
  scheduled: boolean;
  publishTime: string;
  /** AAAA-MM-DD; null quando o conteúdo ainda não tem data. */
  date: string | null;
}

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Segunda-feira da semana de `iso`. */
export function weekStart(iso: string) {
  const dow = (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(iso, -dow);
}

export function summarize(items: OverviewItem[], today: string) {
  const dated = items.filter((i) => i.date);
  const open = dated.filter((i) => i.status !== "PUBLICADO");
  const start = weekStart(today);
  const end = addDays(start, 6);
  const week = dated.filter((i) => i.date! >= start && i.date! <= end).sort((a, b) => a.date!.localeCompare(b.date!) || a.publishTime.localeCompare(b.publishTime));
  const next = open.filter((i) => i.date! >= today).sort((a, b) => a.date!.localeCompare(b.date!) || a.publishTime.localeCompare(b.publishTime))[0] ?? null;
  return {
    week,
    weekDays: Array.from({ length: 7 }, (_, n) => addDays(start, n)),
    next,
    planned: week.length,
    inProduction: items.filter((i) => i.status === "PRODUCAO").length,
    awaitingApproval: open.filter((i) => !i.approved).length,
    ready: open.filter((i) => i.status === "PRONTO" && !i.scheduled).length,
    scheduled: open.filter((i) => i.scheduled).length,
    published: dated.filter((i) => i.status === "PUBLICADO").length,
    late: open.filter((i) => i.date! < today),
    ideasBank: items.filter((i) => !i.date && i.status === "IDEIA"),
  };
}
