import Link from "next/link";
import { agendaMonth } from "@/server/services/agenda";
import { googleEvents } from "@/server/services/google-agenda";
import { addDays } from "@/domain/dates";
import { requirePermission } from "@/server/context";
import { homeOverview } from "@/server/services/home";
import { portalOverview } from "@/server/services/portal-overview";
import { diagnosisInbox } from "@/server/services/diagnosis";
import { commercialSummary } from "@/server/services/commercial";
import { can } from "@/domain/permissions";
import { previousCompetence } from "@/domain/documents";
import { documentsOverview } from "@/server/services/documents";
import { currentMonth, getPortfolio } from "@/server/services/portfolio";
import { getPricingConfig } from "@/server/services/pricing-settings";
import { fmtMoney } from "@/lib/format";
import { CLIENT_FLOW_LABEL } from "@/domain/client-flow";
import { SERVICE_LINE_LABEL, type ServiceLine } from "@/domain/pf-journey";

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

export default async function InicioPage() {
  const actor = await requirePermission("dashboard.view");
  const now = new Date();
  const [d, dx, com] = await Promise.all([homeOverview(actor, now), diagnosisInbox(actor), can(actor, "crm.manage") ? commercialSummary(actor) : Promise.resolve(null)]);
  const portal = await portalOverview(actor);
  const competence = previousCompetence(d.today);
  const [docs, portfolio, pricing] = await Promise.all([
    documentsOverview(actor, competence).catch(() => []),
    can(actor, "finance.view") ? getPortfolio(actor, currentMonth()).catch(() => null) : Promise.resolve(null),
    can(actor, "finance.view") ? getPricingConfig(actor).catch(() => null) : Promise.resolve(null),
  ]);
  const toCollect = docs.filter((c) => c.configured && c.missing.length > 0).sort((a, b) => b.missing.length - a.missing.length).slice(0, 6);
  const target = pricing ? pricing.marginTarget / 100 : 0.35;
  const lowMargin = (portfolio?.rows ?? [])
    .filter((r) => r.status === "ATIVO" && r.marginPct !== null && r.marginPct < target)
    .sort((a, b) => (a.marginPct ?? 0) - (b.marginPct ?? 0))
    .slice(0, 5);
  const concluded = d.clientsToday.filter((c) => c.flow === "CONCLUIDO").length;
  const dxItems = [
    ...(dx.unseen.length ? [{ tone: "warning" as const, emoji: "", title: dx.unseen.length === 1 ? "1 cliente respondeu o mapeamento" : `${dx.unseen.length} clientes responderam o mapeamento`, text: dx.unseen.map((u) => u.name).slice(0, 3).join(", "), href: `/clientes/${dx.unseen[0]!.clientId}?aba=dados`, cta: "Ver respostas" }] : []),
    ...(dx.waiting.length ? [{ tone: "info" as const, emoji: "", title: `${dx.waiting.length} mapeamento${dx.waiting.length > 1 ? "s" : ""} aguardando resposta`, text: dx.waiting.map((w) => w.name).slice(0, 3).join(", "), href: "/clientes", cta: "Ver clientes" }] : []),
  ];
  const attention = [...d.insights, ...dxItems].sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
  const first = actor.name.split(" ")[0];
  const dateLabel = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "America/Sao_Paulo" }).format(now);

  const agendaToday = (await agendaMonth(actor, d.today.slice(0, 7))).events.filter((e) => e.date === d.today && e.kind !== "TAREFA" && e.kind !== "VENCIMENTO");
  const gToday = await googleEvents(actor, d.today, addDays(d.today, 1));
  const appts = [...agendaToday, ...gToday.events].sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));

  return (
    <div className="text-[13px] [&_.text-sm]:text-[13px]">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-gradient-to-br from-brand-900 to-brand-600 px-6 py-6 text-white shadow-lg shadow-brand-900/10">
        <div className="min-w-0">
          <p className="text-[13px] text-brand-200 first-letter:uppercase">{dateLabel}</p>
          <h1 className="font-display mt-1 text-[1.75rem] leading-tight font-medium">{greeting(now)}, {first}</h1>
          <p className="font-lora mt-1.5 text-[15px] text-brand-100 italic">{contextMessage(d.doneToday, d.dayTasks.length, d.overdue)}</p>
          {(d.overdue > 0 || d.waitingClient > 0) && (
            <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Requer atenção">
              <span className="text-xs font-medium text-gold">Requer atenção</span>
              {d.overdue > 0 && <Link href="/tarefas?atrasadas=1" className="rounded-full bg-white/10 px-3 py-1 text-xs hover:bg-white/20"><span className="font-lora text-sm font-semibold">{d.overdue}</span> {d.overdue === 1 ? "tarefa atrasada" : "tarefas atrasadas"}</Link>}
              {d.waitingClient > 0 && <Link href="/tarefas?view=pendencias" className="rounded-full bg-white/10 px-3 py-1 text-xs hover:bg-white/20"><span className="font-lora text-sm font-semibold">{d.waitingClient}</span> aguardando cliente</Link>}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/hoje?aba=resumo-dia" className="btn-secondary">Resumo do dia</Link>
          <Link href="/hoje?aba=foco" className="btn-primary">Focar agora</Link>
        </div>
      </header>

      <section aria-label="Indicadores do dia" className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile href="/hoje" label="Tarefas do dia" value={String(d.dayTasks.length + d.doneToday)} bg="bg-pastel-lav" />
        <Tile href="/hoje?aba=resumo-dia" label="Concluídas" value={String(d.doneToday)} bg="bg-pastel-sage" />
        <Tile href="/hoje" label="Pendentes" value={String(d.dayTasks.length)} bg="bg-pastel-sky" />
        <Tile href="/tarefas?atrasadas=1" label="Atrasadas" value={String(d.overdue)} bg="bg-pastel-rose" tone={d.overdue > 0 ? "text-red-700" : undefined} />
        <Tile href="/hoje" label="Clientes concluídos" value={`${concluded}/${d.clientsToday.length}`} bg="bg-pastel-yel" />
        <Tile href="/tarefas?view=pendencias" label="Aguardando clientes" value={String(d.waitingClient)} bg="bg-pastel-sage" />
      </section>

      {(toCollect.length > 0 || lowMargin.length > 0) && (
        <div className="mb-4 grid gap-4 lg:grid-cols-2">
          {toCollect.length > 0 && (
            <section className="card p-5" aria-label="Cobrar documentos">
              <h2 className="text-[17px] font-medium text-brand-900">Cobrar documentos</h2>
              <p className="mb-3 text-xs text-slate-500">Faltam itens obrigatórios da competência {competence}.</p>
              <ul className="space-y-2 text-[13px]">
                {toCollect.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3">
                    <Link href={`/clientes/${c.id}?aba=dados`} className="min-w-0 truncate font-medium text-brand-900 hover:underline">{c.tradeName}</Link>
                    <span className="shrink-0 text-xs text-slate-500">falta {c.missing.slice(0, 2).join(", ")}{c.missing.length > 2 ? ` +${c.missing.length - 2}` : ""}</span>
                  </li>
                ))}
              </ul>
              <Link href="/documentos" className="mt-3 inline-block text-xs text-brand-700 hover:underline">Ver todos os documentos →</Link>
            </section>
          )}
          {lowMargin.length > 0 && (
            <section className="card p-5" aria-label="Clientes abaixo da margem">
              <h2 className="text-[17px] font-medium text-brand-900">Abaixo da margem alvo</h2>
              <p className="mb-3 text-xs text-slate-500">Margem do mês abaixo de {Math.round(target * 100)}%. Hora de rever escopo ou reajuste.</p>
              <ul className="space-y-2 text-[13px]">
                {lowMargin.map((r) => (
                  <li key={r.id} className="flex items-start justify-between gap-3">
                    <Link href={`/clientes/${r.id}?aba=dados`} className="min-w-0 truncate font-medium text-brand-900 hover:underline">{r.tradeName}</Link>
                    <span className="shrink-0 text-xs text-slate-500"><span className="font-lora text-sm text-red-700">{Math.round((r.marginPct ?? 0) * 100)}%</span> · {r.monthlyFee === null ? "" : fmtMoney(r.monthlyFee)}</span>
                  </li>
                ))}
              </ul>
              <Link href="/gestao?aba=rentabilidade" className="mt-3 inline-block text-xs text-brand-700 hover:underline">Ver rentabilidade →</Link>
            </section>
          )}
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

      {portal && (
        <section className="card mb-4 p-5" aria-label="Portal do cliente">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-medium text-brand-900">Portal do cliente</h2>
            <Link href="/clientes" className="text-xs text-slate-500 hover:underline">Ver clientes</Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {[
              { v: portal.awaiting, l: "pendências aguardando o cliente" },
              { v: portal.analysis, l: "em análise pela Rosan" },
              { v: portal.overdueClients.length, l: "clientes com mensalidade em atraso" },
              { v: portal.draftRequests + portal.draftReports, l: "rascunhos para publicar" },
              { v: portal.remindersDue, l: "lembretes vencidos" },
              { v: portal.failedMails, l: "e-mails com falha de envio" },
            ].map((x) => (
              <div key={x.l} className="rounded-2xl bg-pastel-sand px-4 py-3"><span className="block text-2xl font-light tabular-nums text-brand-900">{x.v}</span><span className="block text-xs text-slate-600">{x.l}</span></div>
            ))}
          </div>
          {portal.returns.length > 0 && (
            <div className="mt-4 rounded-2xl border border-[#D2B37D]/50 bg-[#fbf8f2] p-4" role="region" aria-label="Retornos do cliente aguardando conferência">
              <h3 className="text-sm font-semibold text-brand-900">Retornos do cliente aguardando conferência ({portal.returns.length})</h3>
              <ul className="mt-2 divide-y divide-hair text-sm">
                {portal.returns.slice(0, 8).map((r) => {
                  const open = r.items.filter((i) => i.open);
                  return (
                    <li key={r.id} className="py-2">
                      <Link href={`/clientes/${r.client.id}?aba=solicitacoes&sol=${open[0]?.requestId ?? ""}`} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 hover:underline">
                        <span className="font-medium text-brand-900">{r.client.tradeName} <span className="font-normal text-slate-600">· {r.kind === "RESPOSTAS" ? "respostas enviadas pelo portal" : "informou envio de documentos por e-mail"}</span></span>
                        <span className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</span>
                      </Link>
                      <p className="text-xs text-slate-600">{open.length} {open.length === 1 ? "pendência" : "pendências"} ({open.slice(0, 4).map((i) => i.code).join(", ")}{open.length > 4 ? "…" : ""}) · ação: conferir e concluir, pedir novo envio ou devolver</p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {portal.overdueClients.length > 0 && <p className="mt-3 text-xs text-slate-600">Em atraso: {portal.overdueClients.slice(0, 6).map((c, i) => <span key={c.id}>{i ? ", " : ""}<Link href={`/clientes/${c.id}`} className="underline">{c.name}</Link></span>)}.</p>}
          {portal.activity.length > 0 && (
            <ul className="mt-3 divide-y divide-hair text-sm">
              {portal.activity.map((a) => <li key={a.id} className="flex items-center justify-between gap-3 py-1.5"><span className="min-w-0 truncate">{a.clientName && <strong className="font-medium">{a.clientName}: </strong>}{a.summary}</span><span className="shrink-0 text-xs text-slate-500">{a.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span></li>)}
            </ul>
          )}
        </section>
      )}

      <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-brand-900 px-6 py-5 text-white" aria-label="Fim do dia">
        <div>
          <p className="text-xs text-white/60">Fim do dia</p>
          <p className="text-sm">{d.doneToday} {d.doneToday === 1 ? "tarefa concluída" : "tarefas concluídas"} hoje{d.overdue > 0 ? `, ${d.overdue} em atraso` : ""}.</p>
        </div>
        <Link href="/hoje?aba=resumo-dia" className="rounded-full bg-white px-5 py-2 text-sm font-medium text-brand-900 hover:bg-brand-50">Abrir resumo</Link>
      </section>

    </div>
  );
}
