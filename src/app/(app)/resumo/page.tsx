import Link from "next/link";
import { PageHeader } from "@/components/ui/layout";
import { addDays, diffInDays, instantToLocalDate, localDateTimeToInstant, parseLocalDate, weekday } from "@/domain/dates";
import { cx } from "@/lib/ui";
import { APP_TIMEZONE } from "@/server/config";
import { requireActor } from "@/server/context";
import { prisma } from "@/server/db";
import { clientScope } from "@/server/services/access";
import { can } from "@/domain/permissions";
import { overdueReceivables, receivedBetween } from "@/server/services/receipts";
import { buildTaskWhere } from "@/server/services/tasks";

export const metadata = { title: "Resumo do período" };

const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : `${min} min`);
const TABS = [
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["ano", "Ano"],
] as const;
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export default async function ResumoPeriodo({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const per = p === "mes" || p === "ano" ? p : "semana";
  const actor = await requireActor();
  const now = new Date();
  const today = instantToLocalDate(now, APP_TIMEZONE);
  const { y, m } = parseLocalDate(today);
  const pad = (n: number) => String(n).padStart(2, "0");

  // Período corrente (até hoje) e o anterior, para comparar.
  let from: string, to: string, prevFrom: string, prevTo: string, label: string, prevLabel: string;
  if (per === "semana") {
    from = addDays(today, -((weekday(today) + 6) % 7)); // segunda-feira
    to = addDays(from, 7);
    prevFrom = addDays(from, -7);
    prevTo = from;
    label = "Esta semana";
    prevLabel = "semana passada";
  } else if (per === "mes") {
    from = `${y}-${pad(m)}-01`;
    to = m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`;
    prevFrom = m === 1 ? `${y - 1}-12-01` : `${y}-${pad(m - 1)}-01`;
    prevTo = from;
    label = `${MONTHS[m - 1]} de ${y}`;
    prevLabel = "mês passado";
  } else {
    from = `${y}-01-01`;
    to = `${y + 1}-01-01`;
    prevFrom = `${y - 1}-01-01`;
    prevTo = from;
    label = String(y);
    prevLabel = "ano passado";
  }
  const inst = (d: string) => localDateTimeToInstant(d, "00:00", APP_TIMEZONE);
  const db = (d: string) => new Date(`${d}T00:00:00Z`);
  const mine = buildTaskWhere(actor, { assigneeId: actor.userId });

  const doneIn = (a: string, b: string) => prisma.task.findMany({ where: { AND: [mine, { status: "CONCLUIDA", completedAt: { gte: inst(a), lt: inst(b) } }] }, select: { completedAt: true, clientId: true, client: { select: { tradeName: true } } } });
  const timeIn = (a: string, b: string) => prisma.timeEntry.findMany({ where: { userId: actor.userId, workedOn: { gte: db(a), lt: db(b) } }, select: { minutes: true, workedOn: true, client: { select: { tradeName: true } } } });

  const money = can(actor, "finance.view");
  const [done, prevDone, time, prevTime, focusN, overdue, closings, received, prevReceived, late] = await Promise.all([
    doneIn(from, to),
    doneIn(prevFrom, prevTo),
    timeIn(from, to),
    timeIn(prevFrom, prevTo),
    prisma.focusSession.count({ where: { userId: actor.userId, startedAt: { gte: inst(from), lt: inst(to) }, completed: true } }),
    prisma.task.count({ where: { AND: [mine, { status: { notIn: ["CONCLUIDA", "CANCELADA"] }, dueAt: { lt: inst(today) } }] } }),
    prisma.clientClosing.count({ where: { organizationId: actor.organizationId, closedAt: { gte: inst(from), lt: inst(to) }, client: clientScope(actor) } }),
    money ? receivedBetween(actor, from, to) : Promise.resolve(0),
    money ? receivedBetween(actor, prevFrom, prevTo) : Promise.resolve(0),
    money ? overdueReceivables(actor) : Promise.resolve({ rows: [], total: 0 }),
  ]);

  const minutes = time.reduce((a, e) => a + e.minutes, 0);
  const prevMinutes = prevTime.reduce((a, e) => a + e.minutes, 0);

  const perClient = new Map<string, { done: number; min: number }>();
  for (const t of done) {
    const k = t.client?.tradeName ?? "Internas";
    perClient.set(k, { done: (perClient.get(k)?.done ?? 0) + 1, min: perClient.get(k)?.min ?? 0 });
  }
  for (const e of time) {
    const k = e.client?.tradeName ?? "Internas";
    perClient.set(k, { done: perClient.get(k)?.done ?? 0, min: (perClient.get(k)?.min ?? 0) + e.minutes });
  }
  const rows = [...perClient.entries()].sort((a, b) => b[1].done - a[1].done || b[1].min - a[1].min);

  // Barras: por dia (semana), por semana (mês) ou por mês (ano).
  const buckets: { name: string; n: number }[] = [];
  if (per === "ano") {
    for (let i = 0; i < 12; i++) buckets.push({ name: MONTHS[i]!.slice(0, 3), n: 0 });
    for (const t of done) buckets[Number(instantToLocalDate(t.completedAt!, APP_TIMEZONE).slice(5, 7)) - 1]!.n++;
  } else if (per === "mes") {
    const weeks = Math.ceil(diffInDays(from, to) / 7);
    for (let i = 0; i < weeks; i++) buckets.push({ name: `Sem ${i + 1}`, n: 0 });
    for (const t of done) buckets[Math.floor(diffInDays(from, instantToLocalDate(t.completedAt!, APP_TIMEZONE)) / 7)]!.n++;
  } else {
    for (const n of ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]) buckets.push({ name: n, n: 0 });
    for (const t of done) buckets[diffInDays(from, instantToLocalDate(t.completedAt!, APP_TIMEZONE))]!.n++;
  }
  const max = Math.max(1, ...buckets.map((b) => b.n));

  const msg =
    done.length === 0
      ? "Ainda não há tarefas concluídas neste período. Um passo de cada vez."
      : `Você concluiu ${done.length} tarefa${done.length === 1 ? "" : "s"}${minutes ? ` e registrou ${hm(minutes)} de trabalho` : ""}. Isso é trabalho real, feito.`;

  const cards: [string, string, string | null][] = [
    ["Tarefas concluídas", String(done.length), prevDone.length ? `${prevLabel}: ${prevDone.length}` : null],
    ["Tempo registrado", hm(minutes), prevMinutes ? `${prevLabel}: ${hm(prevMinutes)}` : null],
    ...(money ? ([["Recebido de clientes", received.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), prevReceived ? `${prevLabel}: ${prevReceived.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : null]] as [string, string, string | null][]) : []),
    ["Focos completos", String(focusN), null],
    ["Fechamentos de clientes", String(closings), null],
    ["Atrasadas hoje", String(overdue), null],
  ];
  const pastel = ["bg-pastel-lav", "bg-pastel-sage", "bg-pastel-sky", "bg-pastel-yel", "bg-pastel-rose", "bg-pastel-lav"];

  return (
    <>
      <PageHeader title="Resumo" description={`${label}. ${msg}`} />
      <nav className="mb-4 flex gap-1.5" aria-label="Período">
        {TABS.map(([k, t]) => (
          <Link key={k} href={k === "dia" ? "/resumo-dia" : `/resumo?p=${k}`} aria-current={k === per ? "page" : undefined} className={cx("rounded-full px-4 py-1.5 text-sm", k === per ? "bg-brand-900 text-white" : "bg-white text-brand-900 hover:bg-brand-50")}>
            {t}
          </Link>
        ))}
      </nav>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map(([l, v, d], i) => (
          <div key={l} className={cx("rounded-3xl px-4 py-3.5", pastel[i])}>
            <p className="text-2xl font-light tabular-nums text-brand-900">{v}</p>
            <p className="text-xs text-brand-700">{l}</p>
            {d && <p className="mt-1 text-[11px] text-brand-700">{d}</p>}
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-3 text-sm font-semibold text-brand-900">Concluídas {per === "ano" ? "por mês" : per === "mes" ? "por semana" : "por dia"}</h2>
          <div className="flex h-36 items-end gap-2">
            {buckets.map((b) => (
              <div key={b.name} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[11px] tabular-nums text-brand-700">{b.n || ""}</span>
                <div className="w-full rounded-t-xl bg-gold" style={{ height: `${Math.max(b.n ? 6 : 2, (b.n / max) * 100)}px` }} />
                <span className="text-[11px] text-slate-500">{b.name}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="card p-4">
          <h2 className="mb-2 text-sm font-semibold text-brand-900">Por cliente</h2>
          {rows.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {rows.slice(0, 12).map(([name, v]) => (
                <li key={name} className="flex justify-between gap-3 py-1.5">
                  <span className="truncate">{name}</span>
                  <span className="shrink-0 text-xs text-slate-500">{v.done} concluída{v.done === 1 ? "" : "s"}{v.min ? ` · ${hm(v.min)}` : ""}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Nada registrado neste período ainda.</p>
          )}
        </section>
      </div>
      {money && late.rows.length > 0 && (
        <section className="card mt-4 p-4">
          <h2 className="mb-2 flex items-baseline justify-between text-sm font-semibold text-brand-900">
            Recebimentos em atraso
            <span className="text-xs font-normal text-slate-500">{late.total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} em {late.rows.length} cliente{late.rows.length === 1 ? "" : "s"}</span>
          </h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {late.rows.slice(0, 10).map((r) => (
              <li key={r.clientId} className="flex justify-between gap-3 py-1.5">
                <Link href={`/clientes/${r.clientId}?aba=recebimentos`} className="truncate hover:underline">{r.name}</Link>
                <span className="shrink-0 text-xs text-slate-500">{r.months.length} {r.months.length === 1 ? "mês" : "meses"} · {r.amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">Considera a mensalidade contratada e as baixas registradas a partir de novembro de 2026, quando o controle de recebimentos começou. Conferir também o extrato antes de cobrar.</p>
        </section>
      )}
      <p className="mt-4 text-xs text-slate-500">Dados reais das suas tarefas concluídas, do tempo registrado e dos focos. O recebido vem das baixas feitas no painel de cada cliente (aba Recebimentos). Margem entra quando houver origem de dados.</p>
    </>
  );
}
