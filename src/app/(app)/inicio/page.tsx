import { JOURNEY_STAGES, STAGE_LABEL } from "@/domain/enums";
import Link from "next/link";
import { DayGoalBoard } from "@/components/day-goal-board";
import { dayGoal } from "@/server/services/day-goal";
import { agendaMonth } from "@/server/services/agenda";
import { googleEvents } from "@/server/services/google-agenda";
import { addDays } from "@/domain/dates";
import { STATUS_LABEL } from "@/domain/enums";
import { fmtDateTime, fmtMoney } from "@/lib/format";
import { requirePermission } from "@/server/context";
import { homeOverview } from "@/server/services/home";
import { diagnosisInbox } from "@/server/services/diagnosis";
import { managerDashboard } from "@/server/services/dashboard";
import { commercialSummary } from "@/server/services/commercial";
import { can } from "@/domain/permissions";
import { CLIENT_FLOW_LABEL } from "@/domain/client-flow";
import { SERVICE_LINE_LABEL, type ServiceLine } from "@/domain/pf-journey";
import { TaskTable } from "@/components/task-table";
import { FinishMini, TimerMini } from "@/components/task-timer";
import { fmtMinutes } from "@/lib/format";

export const metadata = { title: "Início" };

const FLOW_CHIP = { CONCLUIDO: "bg-pastel-sage text-brand-900", PENDENTE: "bg-pastel-yel text-brand-900", EM_ANDAMENTO: "bg-pastel-lav text-brand-900" } as const;
const TONE_BAR = { danger: "bg-red-700", warning: "bg-gold", info: "bg-brand-700", success: "bg-emerald-600" } as const;
const TONE_TAG = { danger: "Urgente", warning: "Atenção", info: "Aviso", success: "Em dia" } as const;
const TONE_ORDER = { danger: 0, warning: 1, info: 2, success: 3 } as const;

function greeting(now: Date) {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(now));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

function contextMessage(done: number, open: number, overdue: number) {
  if (open === 0 && done > 0) return "Dia cumprido. Você concluiu tudo o que estava previsto.";
  if (done === 0) return overdue > 0 ? `Um passo de cada vez. Comece pelo que está atrasado (${overdue}).` : "Um passo de cada vez. Abra o primeiro cliente e comece.";
  return `Você já concluiu ${done} tarefa${done === 1 ? "" : "s"} hoje. Faltam ${open}.`;
}

function Tile({ href, label, value, bg, tone }: { href: string; label: string; value: string; bg: string; tone?: string }) {
  return (
    <Link href={href} className={`flex min-h-[92px] flex-col justify-between rounded-3xl px-4 py-3.5 transition-shadow hover:shadow-md ${bg}`}>
      <span className={`text-[28px] leading-none font-light tabular-nums ${tone ?? "text-brand-900"}`}>{value}</span>
      <span className="text-xs text-brand-900/80">{label}</span>
    </Link>
  );
}

function initialsOf(name: string) {
  return name.replace("Amanda ›", "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

function Stat({ href, icon, label, value, cls }: { href: string; icon: string; label: string; value: string; cls: string }) {
  return (
    <Link href={href} className="card flex items-center gap-3 px-3.5 py-3 hover:border-brand-500">
      <span aria-hidden className={`flex h-9 w-9 items-center justify-center rounded-xl text-base ${cls}`}>{icon}</span>
      <span><span className="block text-xs text-slate-500">{label}</span><span className="block text-lg font-semibold text-brand-900 tabular-nums">{value}</span></span>
    </Link>
  );
}

export default async function InicioPage() {
  const actor = await requirePermission("dashboard.view");
  const now = new Date();
  const [d, m, dx, goal, com] = await Promise.all([homeOverview(actor, now), managerDashboard(actor, {}, now), diagnosisInbox(actor), dayGoal(actor, now), can(actor, "crm.manage") ? commercialSummary(actor) : Promise.resolve(null)]);
  const concluded = d.clientsToday.filter((c) => c.flow === "CONCLUIDO").length;
  const attention = [...d.insights].sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
  const maxLoad = Math.max(1, ...m.workload.map((w) => w.open));
  const first = actor.name.split(" ")[0];
  const dateLabel = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "America/Sao_Paulo" }).format(now);
  const total = Math.max(1, d.byStatus.reduce((a, s) => a + s.count, 0));

  const agendaToday = (await agendaMonth(actor, d.today.slice(0, 7))).events.filter((e) => e.date === d.today && e.kind !== "TAREFA" && e.kind !== "VENCIMENTO");
  const gToday = await googleEvents(actor, d.today, addDays(d.today, 1));
  const appts = [...agendaToday, ...gToday.events].sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));

  return (
    <div className="text-[13px] [&_.text-sm]:text-[13px]">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] text-brand-700 first-letter:uppercase">{dateLabel}</p>
          <h1 className="page-title">{greeting(now)}, {first}</h1>
          <p className="mt-1 text-[13px] text-slate-600">{contextMessage(d.doneToday, d.dayTasks.length, d.overdue)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/resumo-dia" className="btn-secondary">Resumo do dia</Link>
          <Link href="/foco" className="btn-primary">Focar agora</Link>
        </div>
      </header>

      <section aria-label="Indicadores do dia" className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile href="/hoje" label="Tarefas do dia" value={String(d.dayTasks.length + d.doneToday)} bg="bg-pastel-lav" />
        <Tile href="/resumo-dia" label="Concluídas" value={String(d.doneToday)} bg="bg-pastel-sage" />
        <Tile href="/hoje" label="Pendentes" value={String(d.dayTasks.length)} bg="bg-pastel-sky" />
        <Tile href="/tarefas?atrasadas=1" label="Atrasadas" value={String(d.overdue)} bg="bg-pastel-rose" tone={d.overdue > 0 ? "text-red-700" : undefined} />
        <Tile href="/hoje" label="Clientes concluídos" value={`${concluded}/${d.clientsToday.length}`} bg="bg-pastel-yel" />
        <Tile href="/pendencias" label="Aguardando clientes" value={String(d.waitingClient)} bg="bg-pastel-sage" />
      </section>

      <DayGoalBoard goal={goal} />

      {dx.unseen.length > 0 && (
        <section className="mb-4 rounded-xl border-2 border-emerald-300 bg-emerald-50 p-4" role="status" aria-label="Diagnósticos respondidos">
          <h2 className="text-[15px] font-bold text-emerald-900">🎉 {dx.unseen.length === 1 ? "1 cliente respondeu o diagnóstico!" : `${dx.unseen.length} clientes responderam o diagnóstico!`}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {dx.unseen.map((u) => (
              <li key={u.clientId}>
                <Link href={`/clientes/${u.clientId}?aba=dados`} className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100">
                  {u.name} <span className="text-xs font-normal text-emerald-700">· {fmtDateTime(u.at)}</span> <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">Ver respostas</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {dx.waiting.length > 0 && (
        <details className="card group mb-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
            <h2 className="text-[15px] font-semibold text-brand-900">📝 Diagnósticos aguardando resposta <span className="ml-1 rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">{dx.waiting.length}</span></h2>
            <span className="text-sm text-brand-700 group-open:hidden">Mostrar ▾</span>
            <span className="hidden text-sm text-brand-700 group-open:inline">Esconder ▴</span>
          </summary>
          <ul className="divide-y divide-hair border-t border-hair">
            {dx.waiting.map((w) => (
              <li key={w.clientId} className="flex items-center justify-between gap-3 px-5 py-2 text-sm">
                <Link href={`/clientes/${w.clientId}?aba=jornada`} className="font-medium text-brand-700 hover:underline">{w.name}</Link>
                <span className="text-xs text-slate-500">link enviado {w.since ? `em ${fmtDateTime(w.since)}` : ""}</span>
              </li>
            ))}
          </ul>
        </details>
      )}


      {d.mrr !== null && (
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat href="/carteira" icon="💰" label="Receita mensal contratada (MRR)" value={fmtMoney(d.mrr)} cls="bg-emerald-50 text-emerald-800" />
        </div>
      )}

      <div className="mb-4 grid gap-4 lg:grid-cols-5">
        <section className="card lg:col-span-3" aria-label="Clientes de hoje">
          <div className="flex items-center justify-between px-5 pt-4">
            <h2 className="text-[17px] font-medium text-brand-900">Clientes de hoje</h2>
            <Link href="/hoje" className="text-xs text-slate-500 hover:underline">Ver por cliente →</Link>
          </div>
          {d.clientsToday.length ? (
            <>
              {(() => {
                const t = d.clientsToday.reduce((a, c) => ({ done: a.done + c.done, total: a.total + c.total }), { done: 0, total: 0 });
                const pct = t.total ? Math.round((t.done / t.total) * 100) : 0;
                return (
                  <div className="mx-5 mt-3 flex items-center gap-3">
                    <div className="h-1.5 flex-1 rounded-full bg-brand-50"><div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} /></div>
                    <span className="text-xs text-slate-500 tabular-nums">{t.done} de {t.total} tarefas · {pct}%</span>
                  </div>
                );
              })()}
              <div className="overflow-x-auto px-5 pb-3 pt-2">
                <table className="w-full text-left text-[13px]">
                  <caption className="sr-only">Clientes de hoje</caption>
                  <thead><tr className="border-b border-hair text-xs font-normal text-slate-500">
                    <th scope="col" className="py-2 pr-3 font-normal">Cliente</th>
                    <th scope="col" className="py-2 pr-3 font-normal">Serviço</th>
                    <th scope="col" className="py-2 pr-3 font-normal">Tarefas</th>
                    <th scope="col" className="py-2 pr-3 font-normal">Próxima atividade</th>
                    <th scope="col" className="py-2 font-normal">Situação</th>
                  </tr></thead>
                  <tbody>
                    {d.clientsToday.slice(0, 8).map((c) => (
                      <tr key={c.id} className="border-b border-hair/60 last:border-0">
                        <td className="py-2.5 pr-3">
                          <Link href={`/clientes/${c.id}`} className="flex items-center gap-2.5 font-medium text-brand-900 hover:underline">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-pastel-lav text-[11px] font-semibold text-brand-700">
                              {c.hasLogo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={`/clientes/${c.id}/logo`} alt="" className="h-full w-full bg-white object-contain" />
                              ) : initialsOf(c.name)}
                            </span>
                            <span className="min-w-0">{c.name}</span>
                          </Link>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-slate-600">{c.serviceLines.length ? c.serviceLines.map((l) => (l === "BPO_FINANCEIRO" ? "BPO Financeiro" : l === "CONSULTORIA_PF" ? "Consultoria PF" : SERVICE_LINE_LABEL[l as ServiceLine] ?? l)).join(", ") : "—"}</td>
                        <td className="py-2.5 pr-3">
                          <span className="flex items-center gap-2">
                            <span className="h-1.5 w-16 rounded-full bg-brand-50"><span className="block h-full rounded-full bg-gold" style={{ width: `${c.total ? (c.done / c.total) * 100 : 0}%` }} /></span>
                            <span className="text-xs text-slate-500 tabular-nums">{c.done}/{c.total}</span>
                          </span>
                        </td>
                        <td className="max-w-[14rem] truncate py-2.5 pr-3 text-slate-600">{c.nextTitle ?? "Nada pendente"}</td>
                        <td className="py-2.5"><span className={`inline-block rounded-full px-3 py-1 text-xs ${FLOW_CHIP[c.flow]}`}>{CLIENT_FLOW_LABEL[c.flow]}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {d.clientsToday.length > 8 && <p className="pt-2 text-xs text-slate-500">+{d.clientsToday.length - 8} clientes em <Link href="/hoje" className="text-brand-700 hover:underline">Hoje, por cliente</Link></p>}
              </div>
            </>
          ) : (
            <p className="p-5 text-sm text-slate-500">Nenhum cliente com tarefa para hoje.</p>
          )}
        </section>

        <section className="card p-5 lg:col-span-2" aria-label="Pede sua atenção">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-medium text-brand-900">Pede sua atenção</h2>
            <span className="text-xs text-slate-500">por urgência</span>
          </div>
          <ul className="mt-3 space-y-3">
            {attention.map((i) => (
              <li key={i.title}>
                <Link href={i.href} className="flex items-stretch gap-3 rounded-xl hover:bg-brand-50/40">
                  <span aria-hidden className={`w-1 shrink-0 rounded-full ${TONE_BAR[i.tone]}`} />
                  <span className="min-w-0 flex-1 py-0.5">
                    <span className="block text-sm font-medium text-brand-900">{i.title}</span>
                    <span className="block text-xs text-slate-500">{i.text}</span>
                  </span>
                  <span className="self-center rounded-full bg-brand-50 px-2.5 py-1 text-[11px] text-slate-600">{TONE_TAG[i.tone]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-5">
        {com && (
          <section className="card p-5 lg:col-span-3" aria-label="Comercial">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-medium text-brand-900">Comercial</h2>
              <Link href="/crm" className="text-xs text-slate-500 hover:underline">Funil →</Link>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { v: com.leads.stages.find((x) => x.stage === "NOVO")?.count ?? 0, l: "novos leads", h: "/crm" },
                { v: com.proposals.waiting, l: "propostas aguardando", h: "/propostas" },
                { v: com.leads.stages.find((x) => x.stage === "REUNIAO")?.count ?? 0, l: "em reunião", h: "/crm" },
                { v: com.leads.followUpsOverdue, l: "retornos vencidos", h: "/crm" },
              ].map((x) => (
                <Link key={x.l} href={x.h} className="rounded-2xl bg-pastel-sand px-4 py-3 hover:shadow-sm">
                  <span className="block text-2xl font-light tabular-nums text-brand-900">{x.v}</span>
                  <span className="block text-xs text-slate-600">{x.l}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
        <section className={`card p-5 ${com ? "lg:col-span-2" : "lg:col-span-5"}`} aria-label="Agenda de hoje">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-medium text-brand-900">Agenda de hoje</h2>
            <Link href={`/agenda/compromisso/novo?data=${d.today}`} className="text-xs text-slate-500 hover:underline">+ Novo</Link>
          </div>
          {appts.length ? (
            <ul className="mt-2 divide-y divide-hair">
              {appts.map((e, i) => (
                <li key={i}>
                  <Link href={e.href} {...(e.external ? { target: "_blank", rel: "noreferrer" } : {})} className="flex items-center gap-3 py-2.5 hover:bg-brand-50/40">
                    <span className="w-20 shrink-0 text-xs text-brand-700 tabular-nums">{e.time ? `${e.time}${e.endTime ? `–${e.endTime}` : ""}` : "Dia todo"}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">{e.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-500">Nada marcado para hoje.</p>
          )}
          {gToday.error && <p className="mt-2 text-xs text-amber-700">Google Agenda indisponível agora.</p>}
        </section>
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-5">
        <section className="card lg:col-span-3" aria-label="Para hoje">
          <div className="flex items-center justify-between border-b border-hair px-5 py-3">
            <h2 className="text-[15px] font-semibold text-brand-900">Para hoje</h2>
            <Link href="/hoje" className="text-sm text-brand-700 hover:underline">Ver tudo →</Link>
          </div>
          {d.dayTasks.length ? (
            <div className="space-y-4 px-5 py-4">
              {(() => {
                const running = d.dayTasks.filter((t) => t.runningSince !== null);
                const groups = new Map<string, typeof d.dayTasks>();
                for (const t of d.dayTasks.filter((t) => t.runningSince === null)) groups.set(t.client, [...(groups.get(t.client) ?? []), t]);
                const meta = new Map(d.dayTasks.map((t) => [t.client, { id: t.clientId, logo: t.hasLogo }]));
                const row = (t: (typeof d.dayTasks)[number]) => (
                  <li key={t.id} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/tarefas/${t.id}`} className="block truncate text-sm font-medium text-brand-900 hover:underline">{t.title}</Link>
                      {t.checkTotal > 0 && (
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1 w-24 rounded-full bg-slate-100"><div className="h-full rounded-full bg-gold" style={{ width: `${(t.checkDone / t.checkTotal) * 100}%` }} /></div>
                          <span className="text-[11px] text-slate-500">{t.checkDone}/{t.checkTotal}</span>
                        </div>
                      )}
                    </div>
                    {t.canTime && <TimerMini taskId={t.id} runningSince={t.runningSince} />}
                    {t.canTime && <FinishMini taskId={t.id} />}
                  </li>
                );
                return (
                  <>
                    {running.length > 0 && (
                      <div className="rounded-xl border-2 border-gold bg-amber-50/40 px-4 py-2">
                        <p className="text-xs font-semibold text-amber-800">Rodando agora</p>
                        <ul className="divide-y divide-amber-100">
                          {running.map((t) => (
                            <li key={t.id} className="flex items-center gap-3 py-2">
                              <div className="min-w-0 flex-1">
                                <Link href={`/tarefas/${t.id}`} className="block truncate text-sm font-medium text-brand-900 hover:underline">{t.title}</Link>
                                <p className="truncate text-xs text-slate-500">{t.client}</p>
                              </div>
                              {t.canTime && <TimerMini taskId={t.id} runningSince={t.runningSince} />}
                              {t.canTime && <FinishMini taskId={t.id} />}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {[...groups.entries()].map(([client, list]) => {
                      const m = meta.get(client);
                      return (
                        <details key={client} open className="group rounded-xl border border-hair px-4 py-2">
                          <summary className="flex cursor-pointer list-none items-center gap-2.5 py-1 text-sm font-semibold text-slate-700">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-hair bg-brand-50 text-[11px] text-brand-700">
                              {m?.logo && m.id ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={`/clientes/${m.id}/logo`} alt="" className="h-full w-full bg-white object-contain" />
                              ) : (
                                initialsOf(client)
                              )}
                            </span>
                            <span className="min-w-0 flex-1 truncate">{m?.id ? <Link href={`/clientes/${m.id}`} className="hover:underline">{client}</Link> : client}</span>
                            <span className="text-xs font-normal text-slate-400">{list.length} {list.length === 1 ? "tarefa" : "tarefas"}</span>
                            <span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span>
                          </summary>
                          <ul className="divide-y divide-slate-100 border-t border-slate-100">{list.map(row)}</ul>
                        </details>
                      );
                    })}
                  </>
                );
              })()}
            </div>
          ) : (
            <p className="p-5 text-sm text-slate-500">{d.doneToday > 0 ? "Tudo feito por hoje. ✨" : "Nada para hoje."}</p>
          )}
        </section>

        <div className="space-y-4 lg:col-span-2">
          <section className="card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-brand-900">Próximos 7 dias</h2>
              <Link href="/tarefas?prazo=7dias" className="text-xs text-brand-700 hover:underline">Ver todas →</Link>
            </div>
            {d.next7.length ? (
              <ul className="mt-2 divide-y divide-hair">
                {d.next7.slice(0, 5).map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <div className="min-w-0"><Link href={`/tarefas/${t.id}`} className="block truncate hover:underline">{t.title}</Link><p className="truncate text-xs text-slate-500">{t.client?.tradeName ?? "Interna"}</p></div>
                    <span className="shrink-0 text-xs text-slate-500">{new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }).format(t.dueAt)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-slate-500">Nada previsto para os próximos 7 dias.</p>}
          </section>
        </div>
      </div>

      <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-brand-900 px-6 py-5 text-white" aria-label="Fim do dia">
        <div>
          <p className="text-xs text-white/60">Fim do dia</p>
          <p className="text-sm">{d.doneToday} {d.doneToday === 1 ? "tarefa concluída" : "tarefas concluídas"} hoje{d.overdue > 0 ? `, ${d.overdue} em atraso` : ""}.</p>
        </div>
        <Link href="/resumo-dia" className="rounded-full bg-white px-5 py-2 text-sm font-medium text-brand-900 hover:bg-brand-50">Abrir resumo</Link>
      </section>

      <details className="group mb-4">
        <summary className="card flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
          <h2 className="text-[15px] font-semibold text-brand-900">Mais análises</h2>
          <span className="text-sm text-brand-700 group-open:hidden">Mostrar ▾</span>
          <span className="hidden text-sm text-brand-700 group-open:inline">Esconder ▴</span>
        </summary>
        <div className="mt-4">

      <details className="card group mb-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
          <h2 className="text-[15px] font-semibold text-brand-900">🧭 Jornada dos clientes</h2>
          <span className="flex items-center gap-3 text-sm text-slate-500">
            <span>{JOURNEY_STAGES.reduce((n, st) => n + (d.journey[st]?.length ?? 0), 0)} clientes</span>
            <span className="text-brand-700 group-open:hidden">Mostrar ▾</span>
            <span className="hidden text-brand-700 group-open:inline">Esconder ▴</span>
          </span>
        </summary>
        <div className="border-t border-hair px-5 pt-2 text-right"><Link href="/biblioteca?secao=jornada" className="text-sm text-brand-700 hover:underline">Ver esteiras →</Link></div>
        <div className="grid grid-cols-2 gap-2 p-3 md:grid-cols-4 xl:grid-cols-8">
          {JOURNEY_STAGES.map((st) => {
            const list = d.journey[st] ?? [];
            return (
              <div key={st} className={`rounded-lg border p-2.5 ${list.length ? "border-brand-200 bg-brand-50/40" : "border-hair bg-slate-50/60"}`}>
                <p className="text-[11px] font-medium text-slate-500">{STAGE_LABEL[st]}</p>
                <p className={`text-xl font-bold ${list.length ? "text-brand-900" : "text-slate-300"}`}>{list.length}</p>
                <ul className="mt-1 space-y-0.5">
                  {list.slice(0, 3).map((c) => <li key={c.id}><Link href={`/clientes/${c.id}`} className="block truncate text-[12px] text-brand-700 hover:underline">{c.name}</Link></li>)}
                  {list.length > 3 && <li className="text-[11px] text-slate-500">+{list.length - 3}</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </details>

      <section className="card mb-4">
        <div className="flex items-center justify-between border-b border-hair px-5 py-3">
          <h2 className="text-[15px] font-semibold text-brand-900">🏢 Tarefas por cliente</h2>
          <Link href="/clientes" className="text-sm text-brand-700 hover:underline">Ver clientes →</Link>
        </div>
        {d.byClient.length ? (
          <div className="grid gap-2.5 p-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {d.byClient.map((c) => {
              const initials = c.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
              return (
                <Link
                  key={c.id ?? "interna"}
                  href={c.id ? `/clientes/${c.id}?aba=hoje` : "/avulsas"}
                  className="group flex items-center gap-3 rounded-xl border border-hair bg-white p-3 transition-colors hover:border-brand-700 hover:bg-brand-50/40"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-hair bg-brand-50 text-sm font-semibold text-brand-700">
                    {c.hasLogo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/clientes/${c.id}/logo`} alt="" className="h-full w-full bg-white object-contain" />
                    ) : (
                      initials
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-brand-900">{c.name}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
                      {c.overdue > 0 && <span className="font-semibold text-red-700">{c.overdue} atrasada{c.overdue === 1 ? "" : "s"}</span>}
                      {c.today > 0 && <span className="font-semibold text-amber-700">{c.today} hoje</span>}
                      {c.overdue === 0 && c.today === 0 && <span className="text-slate-400">em dia</span>}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-sm font-semibold text-slate-700 tabular-nums" title="tarefas em aberto">{c.open}</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="p-5 text-sm text-slate-500">🎉 Nenhuma tarefa em aberto.</p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">

        <section className="card">
          <div className="border-b border-hair px-5 py-3"><h2 className="text-[15px] font-semibold text-brand-900">📊 Distribuição de tarefas</h2></div>
          <ul className="space-y-3 p-5">
            {d.byStatus.map((s) => (
              <li key={s.status}>
                <div className="flex justify-between text-sm"><span>{STATUS_LABEL[s.status]}</span><span className="text-slate-500">{s.count} ({Math.round((s.count / total) * 100)}%)</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(s.count / total) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>

      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <section className="card"><div className="border-b border-hair px-5 py-3"><h2 className="text-[15px] font-semibold text-brand-900">🔴 Tarefas atrasadas</h2></div>
          {m.overdue.rows.length ? <TaskTable rows={m.overdue.rows} compact showAssignee={false} caption="Tarefas atrasadas" /> : <p className="p-5 text-sm text-slate-500">Nenhuma tarefa atrasada. 🎉</p>}
        </section>
        <section className="card"><div className="border-b border-hair px-5 py-3"><h2 className="text-[15px] font-semibold text-brand-900">🔍 Em revisão</h2></div>
          {m.review.rows.length ? <TaskTable rows={m.review.rows} compact showAssignee={false} caption="Tarefas em revisão" /> : <p className="p-5 text-sm text-slate-500">Nenhuma tarefa em revisão.</p>}
        </section>
        <section className="card"><div className="border-b border-hair px-5 py-3"><h2 className="text-[15px] font-semibold text-brand-900">⏳ Aguardando cliente</h2></div>
          {m.waitingClient.rows.length ? <TaskTable rows={m.waitingClient.rows} compact showAssignee={false} caption="Tarefas aguardando cliente" /> : <p className="p-5 text-sm text-slate-500">Nenhuma tarefa aguardando cliente.</p>}
        </section>
        <section className="card"><div className="border-b border-hair px-5 py-3"><h2 className="text-[15px] font-semibold text-brand-900">👥 Carga por operador</h2></div>
          {m.workload.length ? (
            <ul className="space-y-3 p-5">
              {m.workload.map((w) => (
                <li key={w.assigneeId ?? "none"}>
                  <div className="flex items-center justify-between text-sm"><span className="font-medium">{w.name}</span><span className="text-xs text-slate-600">{w.open} abertas · <span className={w.overdue ? "font-semibold text-red-700" : ""}>{w.overdue} atrasadas</span> · {fmtMinutes(w.estimatedMinutes)}</span></div>
                  <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden><div className="bg-red-500" style={{ width: `${(w.overdue / maxLoad) * 100}%` }} /><div className="bg-brand-500" style={{ width: `${((w.open - w.overdue) / maxLoad) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-sm text-slate-500">Sem tarefas abertas.</p>}
        </section>
      </div>
        </div>
      </details>
    </div>
  );
}
