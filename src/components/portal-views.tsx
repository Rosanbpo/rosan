import Link from "next/link";
import type { ReactNode } from "react";
import { REQUEST_CHANNEL, REQUEST_KIND, REQUEST_STATUS, REPORT_TYPE, competenceLabel, type RequestChannel, type RequestStatus, type ReportType } from "@/domain/client-requests";
import { cx } from "@/lib/ui";
import { ATTENDANCE_LABEL, PAYMENT_LABEL, type PaymentSituation, portalFeed, portalFinance, portalHome } from "@/server/services/portal-data";
import { portalReports, portalClosings } from "@/server/services/client-reports";
import { portalRequests } from "@/server/services/client-requests";
import { PortalResponder, type PRequest } from "@/components/portal-responder";
import type { PortalSession } from "@/server/services/portal-auth";
import { portalMeetings } from "@/server/services/meetings";
import { portalCommitments } from "@/server/services/minutes";
import { MEETING_STATUS, type MeetingStatus } from "@/domain/meetings";
import { DeclareButton } from "@/components/declare-button";
import { portalJourney } from "@/server/services/client-journey";
import { JOURNEY_STATUS } from "@/domain/client-journey";
import { dashboardSsoConfig } from "@/server/dashboard-sso";
import { BarChart3, Bell, CalendarDays, FileText, Home, ListChecks, Menu, Receipt, Route } from "lucide-react";

/** Telas do portal. A mesma implementação serve ao cliente e à prévia da gestora (somente leitura). */
export interface ViewCtx {
  session: PortalSession;
  clientId: string;
  /** Prefixo dos links (portal real ou prévia). */
  base: string;
  /** Somente leitura: esconde formulários de resposta. */
  readOnly?: boolean;
  /** Endereço do arquivo de um relatório. */
  fileHref: (reportId: string) => string;
  flash?: { ok?: string; erro?: string };
}

export const PORTAL_SECTIONS = [
  { slug: "", label: "Início", icon: Home, menu: true },
  { slug: "jornada", label: "Minha jornada", icon: Route, menu: true },
  { slug: "pendencias", label: "Pendências", icon: ListChecks, menu: true },
  { slug: "reunioes", label: "Reuniões", icon: CalendarDays, menu: true },
  { slug: "dashboard", label: "Dashboard financeiro", icon: BarChart3, menu: true },
  { slug: "relatorios", label: "Relatórios", icon: FileText, menu: true },
  { slug: "mensalidades", label: "Mensalidades", icon: Receipt, menu: true },
  { slug: "historico", label: "Notificações", icon: Bell, menu: true },
  { slug: "compromissos", label: "Combinados e compromissos", icon: ListChecks, menu: false },
] as const;
const MOBILE_MAIN = ["", "pendencias", "reunioes", "relatorios"];

const brl = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const day = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");
const dt = (d: Date | null) => (d ? d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—");
const dday = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

const PAY_TONE: Record<PaymentSituation, string> = { EM_DIA: "bg-emerald-50 text-emerald-800", PAGAMENTO_CONFIRMADO: "bg-emerald-50 text-emerald-800", AGUARDANDO_PAGAMENTO: "bg-amber-50 text-amber-900", EM_ATRASO: "bg-red-50 text-red-800", SEM_MENSALIDADE: "bg-slate-100 text-slate-700" };
const REQ_TONE: Record<string, string> = { PUBLICADA: "bg-amber-50 text-amber-900", EM_ANALISE: "bg-sky-50 text-sky-800", CLIENTE_INFORMOU_ENVIO: "bg-indigo-50 text-indigo-800", AGUARDANDO_CLIENTE: "bg-amber-50 text-amber-900", CONCLUIDA: "bg-emerald-50 text-emerald-800", CANCELADA: "bg-slate-100 text-slate-600" };

export const Pill = ({ tone, children }: { tone: string; children: ReactNode }) => <span className={cx("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", tone)}>{children}</span>;
const Card = ({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="rounded-2xl border border-[#e8e6e1] bg-white">
    {title && <header className="flex items-center justify-between gap-3 border-b border-[#eeece7] px-5 py-3.5"><h2 className="text-[15px] font-medium text-[#071938]">{title}</h2>{action}</header>}
    <div className="p-5">{children}</div>
  </section>
);
const Title = ({ children, sub }: { children: ReactNode; sub?: string }) => <header className="mb-6"><h1 className="text-2xl font-semibold text-[#071938]">{children}</h1>{sub && <p className="mt-1 text-sm text-slate-600">{sub}</p>}</header>;
const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-2xl border border-dashed border-[#d9d6cf] bg-white p-6 text-center text-sm text-slate-600">{children}</p>;
const Flash = ({ f }: { f?: ViewCtx["flash"] }) => (f?.ok ? <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{f.ok}</p> : f?.erro ? <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{f.erro}</p> : null);

export function PortalMenu({ base, current, extra }: { base: string; current: string; extra?: string }) {
  const items = PORTAL_SECTIONS.filter((x) => x.menu);
  const href = (slug: string) => `${base}${slug ? `/${slug}` : ""}${extra ?? ""}`;
  const active = current === "compromissos" ? "pendencias" : current;
  return (
    <>
      <aside className="hidden shrink-0 bg-[#ecebe8] md:block md:w-60">
        <nav aria-label="Menu do portal" className="sticky top-0 px-5 py-7">
          <p className="mb-4 text-[11px] font-medium tracking-[0.15em] text-slate-500">MENU</p>
          <div className="flex flex-col gap-1">
            {items.map((x) => {
              const on = x.slug === active;
              return <Link key={x.slug} href={href(x.slug)} aria-current={on ? "page" : undefined} className={cx("flex items-center gap-3 rounded-lg px-2 py-2 text-[13px]", on ? "bg-white/70 font-semibold text-[#071938]" : "text-slate-500 hover:bg-white/50 hover:text-[#071938]")}><x.icon aria-hidden className="h-4 w-4" />{x.label}</Link>;
            })}
          </div>
        </nav>
      </aside>
      <nav aria-label="Menu do portal" className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-[#e8e6e1] bg-white md:hidden">
        {items.filter((x) => MOBILE_MAIN.includes(x.slug)).map((x) => {
          const on = x.slug === active;
          return <Link key={x.slug} href={href(x.slug)} aria-current={on ? "page" : undefined} className={cx("flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px]", on ? "font-semibold text-[#071938]" : "text-slate-500")}><x.icon aria-hidden className="h-5 w-5" />{x.label.split(" ")[0]}</Link>;
        })}
        <details className="relative flex-1">
          <summary className="flex cursor-pointer list-none flex-col items-center gap-0.5 py-2 text-[11px] text-slate-500"><Menu aria-hidden className="h-5 w-5" />Mais</summary>
          <div className="absolute bottom-full right-2 mb-2 w-56 rounded-2xl border border-[#e8e6e1] bg-white p-2 shadow-sm">
            {items.filter((x) => !MOBILE_MAIN.includes(x.slug)).map((x) => <Link key={x.slug} href={href(x.slug)} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-[#071938] hover:bg-[#f3f2ee]"><x.icon aria-hidden className="h-4 w-4" />{x.label}</Link>)}
          </div>
        </details>
      </nav>
    </>
  );
}

const JOURNEY_TONE: Record<string, string> = { CONCLUIDA: "bg-emerald-50 text-emerald-800", EM_ANDAMENTO: "bg-sky-50 text-sky-800", AGUARDANDO_CLIENTE: "bg-amber-50 text-amber-900", AGUARDANDO_ROSAN: "bg-indigo-50 text-indigo-800", PROXIMA: "bg-slate-100 text-slate-600" };

const PRIM = "rounded-2xl border border-[#e8e6e1] bg-white p-5";

export async function HomeView(c: ViewCtx) {
  const [h, j, m, k, reqs] = await Promise.all([portalHome(c.session, c.clientId), portalJourney(c.session, c.clientId), portalMeetings(c.session, c.clientId), portalCommitments(c.session, c.clientId), portalRequests(c.session, c.clientId)]);
  const f = h.finance;
  const first = c.session.user.id === "preview" ? "" : c.session.user.name.split(" ")[0]!;
  const today = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" });
  type Att = { key: string; title: string; sub: string; tone: string; label: string; rank: number };
  const att: Att[] = [];
  for (const r of reqs) {
    if (r.status === "PUBLICADA" || r.status === "AGUARDANDO_CLIENTE") att.push({ key: r.id, title: r.title, sub: REQUEST_KIND[r.kind as keyof typeof REQUEST_KIND], tone: "bg-amber-50 text-amber-900", label: "Aguardando você", rank: 1 });
    else if (r.status === "EM_ANALISE" || r.status === "CLIENTE_INFORMOU_ENVIO") att.push({ key: r.id, title: r.title, sub: REQUEST_KIND[r.kind as keyof typeof REQUEST_KIND], tone: "bg-sky-50 text-sky-800", label: "Em análise pela Rosan", rank: 3 });
  }
  for (const g of k.groups) for (const t of g.actions) {
    if (["CONCLUIDA", "CANCELADA"].includes(t.status)) continue;
    att.push({ key: t.id, title: t.title, sub: `Compromisso da reunião · prazo ${day(t.dueOn)}`, tone: t.status === "ATRASADA" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900", label: t.status === "ATRASADA" ? "Atrasada" : t.declared ? "Rosan vai conferir" : "Aguardando você", rank: t.status === "ATRASADA" ? 0 : t.declared ? 3 : 1 });
  }
  att.sort((x, y) => x.rank - y.rank);
  const shown = att.slice(0, 5);
  const mine = att.filter((a) => a.rank <= 1).length;
  const implantacao = h.client.status === "IMPLANTACAO";
  const stageIdx = j.current ? j.stages.indexOf(j.current) + 1 : 0;
  return (
    <div className="space-y-4">
      <header className="mb-2">
        <p className="text-[11px] font-medium tracking-wide text-slate-500 first-letter:uppercase">{today}</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#071938]">{first ? `Olá, ${first}!` : "Olá!"}</h1>
        <p className="mt-1 text-sm text-slate-600">Acompanhe sua empresa e sua jornada com a Rosan.</p>
      </header>

      <section className={PRIM}>
        <h2 className="text-[15px] font-medium text-[#071938]">Sua jornada com a Rosan</h2>
        {j.current ? (
          <>
            <div className="mt-3 flex items-baseline justify-between gap-3 text-xs text-slate-600"><span>{implantacao ? "Implantação em andamento" : JOURNEY_STATUS[j.current.status]}</span>{j.progress.pct !== null && <span className="font-medium tabular-nums text-[#071938]">{j.progress.pct}%</span>}</div>
            {j.progress.pct !== null && <div className="mt-2 h-2 rounded-full bg-[#ebe9e4]"><div className="h-2 rounded-full bg-[#a8936f]" style={{ width: `${Math.max(j.progress.pct, 3)}%` }} /></div>}
            <p className="mt-3 text-xs text-[#8a6f4d]">Etapa atual: {j.current.name}{j.progress.total > 0 ? ` (${stageIdx} de ${j.progress.total})` : ""}</p>
          </>
        ) : (
          <p className="mt-3 text-sm text-slate-600">{j.stages.length > 0 ? "Todas as etapas da jornada foram concluídas." : implantacao ? "Sua implantação está em andamento. Os detalhes aparecem aqui assim que a Rosan organizar a jornada." : "Os detalhes da sua jornada aparecem aqui assim que a Rosan os organizar."}</p>
        )}
        <Link href={`${c.base}/jornada`} className="mt-4 inline-block text-sm font-medium text-[#071938] hover:underline">Acompanhar jornada →</Link>
      </section>

      <section className={PRIM}>
        <div className="flex items-start justify-between gap-3"><h2 className="text-[15px] font-medium text-[#071938]">Sua próxima reunião</h2><CalendarDays aria-hidden className="h-5 w-5 text-[#a8936f]" /></div>
        {m.next ? (
          <>
            <p className="mt-4 text-lg font-semibold text-[#071938]">{m.next.title}</p>
            <p className="mt-1 text-xs text-slate-600">{day(m.next.date)} · {m.next.startTime.replace(":", "h")} · {m.next.format === "ONLINE" ? "Online" : `Presencial${m.next.location ? ` · ${m.next.location}` : ""}`}</p>
            {m.next.link && <a href={m.next.link} target="_blank" rel="noopener noreferrer" className="mt-4 block rounded-xl bg-[#0d2147] px-4 py-3 text-center text-sm font-medium text-white hover:bg-[#162d5c]">Acessar reunião</a>}
          </>
        ) : <p className="mt-3 text-sm text-slate-600">Nenhuma reunião agendada no momento. Quando a Rosan marcar, ela aparece aqui.</p>}
      </section>

      <section className={PRIM}>
        <div className="flex items-center justify-between gap-3"><h2 className="text-[15px] font-medium text-[#071938]">O que precisa da sua atenção</h2>{att.length > 0 && <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium", mine > 0 ? "bg-[#fbe5da] text-[#9a4a26]" : "bg-sky-50 text-sky-800")}>{mine > 0 ? (mine === 1 ? "1 pendente" : `${mine} pendentes`) : "em análise"}</span>}</div>
        {shown.length === 0 ? <p className="mt-3 text-sm text-slate-600">Tudo em dia por aqui. Quando houver algo para você, aparece neste espaço.</p> : (
          <ul className="mt-3 divide-y divide-[#eeece7]">{shown.map((a) => <li key={a.key} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="min-w-0 text-sm text-slate-700"><span className="block truncate">{a.title}</span><span className="block text-xs text-slate-500">{a.sub}</span></span><Pill tone={a.tone}>{a.label}</Pill></li>)}</ul>
        )}
        <Link href={`${c.base}/pendencias`} className="mt-3 inline-block text-sm font-medium text-[#071938] hover:underline">Ver todas as pendências →</Link>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href={`${c.base}/mensalidades`} className={cx(PRIM, "block hover:border-[#d2cfc7]")}><Receipt aria-hidden className="h-4 w-4 text-[#a8936f]" /><p className="mt-3 text-xs text-slate-500">Mensalidade</p><p className="mt-0.5 text-lg font-semibold text-[#071938]">{PAYMENT_LABEL[f.situation]}</p>{f.monthlyFee !== null && <p className="text-xs text-slate-500">{brl(f.monthlyFee)}{f.billingDay ? ` · vence dia ${f.billingDay}` : ""}</p>}</Link>
        <Link href={`${c.base}/relatorios`} className={cx(PRIM, "block hover:border-[#d2cfc7]")}><FileText aria-hidden className="h-4 w-4 text-[#a8936f]" /><p className="mt-3 text-xs text-slate-500">Relatórios</p><p className="mt-0.5 text-lg font-semibold text-[#071938]">{h.reportCount === 0 ? "Nenhum ainda" : `${h.reportCount} disponíve${h.reportCount === 1 ? "l" : "is"}`}</p>{h.latestReports[0] && <p className="text-xs capitalize text-slate-500">Último: {competenceLabel(h.latestReports[0].competence)}</p>}</Link>
        <Link href={`${c.base}/dashboard`} className={cx(PRIM, "block hover:border-[#d2cfc7]")}><BarChart3 aria-hidden className="h-4 w-4 text-[#a8936f]" /><p className="mt-3 text-xs text-slate-500">Dashboard financeiro</p><p className="mt-0.5 text-lg font-semibold text-[#071938]">{h.lastClosing ? <span className="capitalize">{competenceLabel(h.lastClosing.competence)}</span> : "Em implantação"}</p></Link>
        <Link href={`${c.base}/historico`} className={cx(PRIM, "block hover:border-[#d2cfc7]")}><Bell aria-hidden className="h-4 w-4 text-[#a8936f]" /><p className="mt-3 text-xs text-slate-500">Últimas atualizações</p><p className="mt-0.5 text-sm font-medium text-[#071938]">{h.feed[0] ? h.feed[0].title : "Nenhuma novidade por enquanto"}</p>{h.feed[0] && <p className="text-xs text-slate-500">{dt(h.feed[0].at)}</p>}</Link>
      </div>
    </div>
  );
}

export async function JornadaView(c: ViewCtx) {
  const j = await portalJourney(c.session, c.clientId);
  const dot: Record<string, string> = { CONCLUIDA: "bg-emerald-600", EM_ANDAMENTO: "bg-[#0d2147]", AGUARDANDO_CLIENTE: "bg-amber-500", AGUARDANDO_ROSAN: "bg-indigo-500", PROXIMA: "bg-slate-300" };
  return (
    <>
      <Title sub="Cada etapa do seu acompanhamento com a Rosan. A equipe atualiza o andamento aqui.">Minha jornada</Title>
      {j.stages.length === 0 ? <Empty>A jornada da sua empresa ainda não foi configurada. Assim que a Rosan a organizar, as etapas aparecem aqui.</Empty> : (
        <>
          {j.progress.pct !== null && <div className="mb-5 rounded-2xl border border-[#e8e6e1] bg-white p-5"><div className="flex items-baseline justify-between"><p className="text-sm font-medium text-[#071938]">Progresso geral</p><p className="text-sm tabular-nums text-slate-600">{j.progress.done} de {j.progress.total} etapas</p></div><div className="mt-2 h-2 rounded-full bg-[#ece5d6]"><div className="h-2 rounded-full bg-[#0d2147]" style={{ width: `${j.progress.pct}%` }} /></div></div>}
          <ol className="relative space-y-3 border-l-2 border-[#e8e6e1] pl-6">
            {j.stages.map((s, i) => (
              <li key={s.id} className="relative">
                <span aria-hidden className={cx("absolute -left-[33px] top-5 h-3 w-3 rounded-full ring-4 ring-[#f6f6f4]", dot[s.status])} />
                <article className={cx("rounded-2xl border bg-white p-5", j.current?.id === s.id ? "border-[#071938]" : "border-[#e8e6e1]")}>
                  <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold text-[#071938]">{i + 1}. {s.name}</h3><Pill tone={JOURNEY_TONE[s.status] ?? "bg-slate-100 text-slate-700"}>{s.statusLabel}</Pill></div>
                  {s.description && <p className="mt-1 text-sm text-slate-600">{s.description}</p>}
                  <p className="mt-2 text-xs text-slate-500">{s.completedOn ? `Concluída em ${day(s.completedOn)}` : ""}{s.completedOn && s.owner ? " · " : ""}{s.owner ? `Responsável: ${s.owner}` : ""}</p>
                  {s.clientAction && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><span className="font-medium">O que precisa de você: </span>{s.clientAction}</p>}
                </article>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}

export async function PendenciasView(c: ViewCtx) {
  const list = await portalRequests(c.session, c.clientId);
  const active = list.filter((r) => !["CONCLUIDA", "CANCELADA"].includes(r.status));
  const closed = list.filter((r) => ["CONCLUIDA", "CANCELADA"].includes(r.status));
  const item = (r: (typeof list)[number]) => (
    <details key={r.id} open={r.status === "PUBLICADA"} className="group rounded-2xl border border-[#e8e6e1] bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-5 py-4">
        <div className="min-w-0"><p className="font-semibold text-[#071938]">{r.title}</p><p className="text-xs text-slate-500">{r.code} · {REQUEST_KIND[r.kind as keyof typeof REQUEST_KIND]}{r.category ? ` · ${r.category}` : ""} · publicada em {dt(r.publishedAt)}{r.dueOn ? ` · prazo ${day(dday(r.dueOn))}` : ""}</p></div>
        <Pill tone={REQ_TONE[r.status] ?? "bg-slate-100 text-slate-700"}>{REQUEST_STATUS[r.status as RequestStatus]}</Pill>
      </summary>
      <div className="space-y-4 border-t border-[#eeece7] px-5 py-4">
        <p className="whitespace-pre-line text-sm text-slate-700">{r.description}</p>
        {(r.orientation || r.channel) && (
          <div className="rounded-xl bg-[#f3f2ee] p-4 text-sm">
            {r.orientation && <p><span className="font-medium text-[#071938]">O que fazer: </span><span className="whitespace-pre-line text-slate-700">{r.orientation}</span></p>}
            {r.channel && <p className={r.orientation ? "mt-1.5" : ""}><span className="font-medium text-[#071938]">Envie o retorno por: </span><span className="text-slate-700">{REQUEST_CHANNEL[r.channel as RequestChannel]}</span></p>}
            <p className="mt-1.5 text-xs text-slate-500">A Rosan atualiza o andamento aqui depois de analisar o seu retorno.</p>
          </div>
        )}
        {r.events.length > 0 && (
          <ol className="space-y-2 border-l-2 border-[#e8e6e1] pl-4">
            {r.events.map((e) => (
              <li key={e.id} className="text-sm"><p className="font-medium text-[#071938]">{e.kind === "PUBLICADA" ? "Publicada" : e.kind === "EDITADA" ? "Atualizada" : e.toStatus ? REQUEST_STATUS[e.toStatus as RequestStatus] : "Atualização"}</p><p className="text-xs text-slate-500">{dt(e.createdAt)}</p>{e.body && e.kind !== "PUBLICADA" && <p className="whitespace-pre-line text-slate-700">{e.body}</p>}</li>
            ))}
          </ol>
        )}
      </div>
    </details>
  );
  const waiting = active.filter((r) => r.status === "PUBLICADA");
  const returned = active.filter((r) => r.status === "AGUARDANDO_CLIENTE");
  const analysis = active.filter((r) => r.status === "EM_ANALISE" || r.status === "CLIENTE_INFORMOU_ENVIO");
  const docs = active.filter((r) => r.kind === "DOCUMENTO").length;
  const commit = await portalCommitments(c.session, c.clientId);
  const openActions = commit.pending;
  const Chip = ({ n, label, tone }: { n: number; label: string; tone: string }) => <span className={cx("rounded-full px-3 py-1 text-xs font-medium", tone)}>{n} {label}</span>;
  const group = (title: string, rows: typeof list) => rows.length > 0 && (<section className="space-y-3"><h2 className="pt-4 text-base font-semibold text-[#071938]">{title}</h2>{rows.map(item)}</section>);
  return (
    <>
      <Title sub="O que a Rosan precisa de você e o andamento de cada pendência.">Pendências</Title>
      <div className="mb-5 flex flex-wrap gap-2">
        <Chip n={waiting.length + returned.length} label="aguardando sua resposta" tone="bg-amber-50 text-amber-900" />
        <Chip n={docs} label={docs === 1 ? "documento solicitado" : "documentos solicitados"} tone="bg-[#f1ece0] text-[#6E4E40]" />
        <Chip n={analysis.length} label="em análise pela Rosan" tone="bg-sky-50 text-sky-800" />
        <Chip n={openActions} label={openActions === 1 ? "compromisso de reunião" : "compromissos de reunião"} tone="bg-slate-100 text-slate-700" />
        <Chip n={closed.length} label={closed.length === 1 ? "concluída" : "concluídas"} tone="bg-emerald-50 text-emerald-800" />
      </div>
      {list.length === 0 && commit.groups.length === 0 ? <Empty>Nenhuma pendência por enquanto. Quando houver algo para você, aparece aqui e você recebe um e-mail.</Empty> : (
        <div className="space-y-3">
          {active.length === 0 && <Empty>Nada em aberto nas solicitações. Tudo em dia!</Empty>}
          {active.length > 0 && (
            <PortalResponder
              clientId={c.clientId}
              clientName={c.session.clients.find((x) => x.id === c.clientId)?.name ?? "Empresa"}
              readOnly={!!c.readOnly}
              requests={active.map((r): PRequest => ({ id: r.id, code: r.code, kind: r.kind, title: r.title, description: r.description, orientation: r.orientation, status: r.status, amount: r.amount, occurredOn: dday(r.occurredOn), bank: r.bank, questions: r.questions.map((q) => ({ ...q, answers: q.answers.map((a) => ({ round: a.round, body: a.body, status: a.status })) })) }))}
            />
          )}
          {group("Aguardando sua resposta", waiting)}
          {group("Aguardando novo retorno", returned)}
          {group("Em análise pela Rosan", analysis)}
          {commit.groups.length > 0 && <section className="space-y-3"><h2 className="pt-4 text-base font-semibold text-[#071938]">Compromissos das reuniões</h2><CommitmentsBlock {...c} /></section>}
          {closed.length > 0 && <details className="pt-2"><summary className="cursor-pointer text-sm text-slate-500">Concluídas e canceladas ({closed.length})</summary><div className="mt-3 space-y-3">{closed.map(item)}</div></details>}
        </div>
      )}
    </>
  );
}

export async function DashboardView(c: ViewCtx) {
  const closings = await portalClosings(c.session, c.clientId);
  // O botão só aparece no portal real (não na prévia da gestora) e com o SSO configurado.
  const sso = !c.readOnly && dashboardSsoConfig() !== null;
  const q = c.session.clients.length > 1 ? `?empresa=${c.clientId}` : "";
  const openCard = (
    <Card>
      <p className="font-medium text-[#071938]">Seus indicadores financeiros estão no Dashboard Financeiro.</p>
      <p className="mt-1 text-sm text-slate-600">Os meses aparecem lá assim que a Rosan publica o fechamento.</p>
      {/* Link comum (sem pré-carregamento): o bilhete só é gerado no clique. */}
      <a href={`${c.base}/dashboard/abrir${q}`} rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#071938] px-4 py-2 text-sm font-medium text-white hover:bg-[#0d2a5c]"><BarChart3 aria-hidden className="h-4 w-4" />Abrir Dashboard Financeiro</a>
    </Card>
  );
  if (sso) return (
    <>
      <Title sub="Os indicadores do fechamento de cada mês, organizados por competência.">Dashboard financeiro</Title>
      <div className="space-y-4">
        {openCard}
        {closings.length > 0 && <Card title="Fechamentos disponibilizados"><ul className="divide-y divide-slate-100">{closings.map((x) => <li key={x.id} className="flex items-center justify-between py-2.5 text-sm"><span className="font-medium capitalize text-[#071938]">{competenceLabel(x.competence)}</span><span className="text-xs text-slate-500">Disponibilizado em {dt(x.publishedAt)}</span></li>)}</ul></Card>}
      </div>
    </>
  );
  return (
    <>
      <Title sub="Os indicadores do fechamento de cada mês, organizados por competência.">Dashboard financeiro</Title>
      {closings.length === 0 ? (
        <Card><p className="font-medium text-[#071938]">Dashboard em implantação. Assim que seu fechamento mensal estiver disponível, você poderá acompanhar seus indicadores financeiros por aqui.</p></Card>
      ) : (
        <div className="space-y-4">
          <Card title="Fechamentos disponibilizados">
            <ul className="divide-y divide-slate-100">{closings.map((x) => <li key={x.id} className="flex items-center justify-between py-2.5 text-sm"><span className="font-medium capitalize text-[#071938]">{competenceLabel(x.competence)}</span><span className="text-xs text-slate-500">Disponibilizado em {dt(x.publishedAt)}</span></li>)}</ul>
          </Card>
          <Card><p className="font-medium text-[#071938]">Indicadores em implantação</p><p className="mt-1 text-sm text-slate-600">Os gráficos e indicadores de cada competência serão exibidos aqui quando o dashboard for liberado. Os fechamentos acima ficam registrados desde já, e os relatórios do mês estão em Relatórios.</p></Card>
        </div>
      )}
    </>
  );
}

export async function RelatoriosView(c: ViewCtx) {
  const list = await portalReports(c.session, c.clientId);
  const months = [...new Set(list.map((r) => r.competence))];
  return (
    <>
      <Title sub="Relatórios enviados pela Rosan, por competência e tipo. Os anteriores continuam disponíveis.">Relatórios</Title>
      {list.length === 0 ? <Empty>Nenhum relatório publicado ainda. Quando a Rosan publicar, você recebe um e-mail.</Empty> : (
        <div className="space-y-5">
          {months.map((m) => (
            <Card key={m} title={competenceLabel(m).replace(/^./, (s) => s.toUpperCase())}>
              <ul className="divide-y divide-slate-100">
                {list.filter((r) => r.competence === m).map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span><span className="font-medium text-[#071938]">{REPORT_TYPE[r.type as ReportType]}</span><span className="block text-xs text-slate-500">{r.title}{r.description ? ` — ${r.description}` : ""} · {r.fileName} · disponibilizado em {dt(r.publishedAt)}</span></span>
                    <a href={c.fileHref(r.id)} className="rounded-lg border border-[#071938]/30 px-3 py-1.5 text-[#071938] hover:bg-[#f3f2ee]">Abrir ou baixar</a>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

export async function MensalidadesView(c: ViewCtx) {
  const f = await portalFinance(c.session, c.clientId);
  return (
    <>
      <Title sub="Mensalidade contratada e situação dos pagamentos.">Mensalidades</Title>
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card><p className="text-xs text-slate-500">Valor da mensalidade</p><p className="mt-1 text-xl font-semibold tabular-nums text-[#071938]">{brl(f.monthlyFee)}</p></Card>
        <Card><p className="text-xs text-slate-500">Vencimento</p><p className="mt-1 text-xl font-semibold text-[#071938]">{f.billingDay ? `Dia ${f.billingDay}` : "—"}</p></Card>
        <Card><p className="text-xs text-slate-500">Situação atual</p><div className="mt-2"><Pill tone={PAY_TONE[f.situation]}>{PAYMENT_LABEL[f.situation]}</Pill></div></Card>
      </div>
      <Card title="Histórico de pagamentos">
        {f.history.every((h) => h.status === "SEM_VALOR") ? <Empty>Sem mensalidade cadastrada para mostrar.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-slate-500"><tr><th className="pb-2">Competência</th><th className="pb-2">Valor</th><th className="pb-2">Vencimento</th><th className="pb-2">Situação</th><th className="pb-2">Pago em</th><th className="pb-2">Fatura</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{f.history.map((h) => (
              <tr key={h.competence}><td className="py-2.5 capitalize">{competenceLabel(h.competence)}</td><td className="py-2.5 tabular-nums">{brl(h.expected)}</td><td className="py-2.5">{day(h.dueOn)}</td>
                <td className="py-2.5"><Pill tone={h.status === "RECEBIDO" ? "bg-emerald-50 text-emerald-800" : h.overdue ? "bg-red-50 text-red-800" : h.status === "PARCIAL" ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-700"}>{h.status === "RECEBIDO" ? "Pago" : h.overdue ? "Em atraso" : h.status === "PARCIAL" ? "Pagamento parcial" : "Aguardando pagamento"}</Pill></td>
                <td className="py-2.5">{day(h.paidOn)}</td><td className="py-2.5">{h.invoiceUrl ? <a href={h.invoiceUrl} target="_blank" rel="noopener noreferrer" className="text-[#6E4E40] underline">Abrir fatura</a> : <span className="text-slate-400">—</span>}</td></tr>
            ))}</tbody></table></div>
        )}
        <p className="mt-3 text-xs text-slate-500">A situação acompanha os recebimentos registrados pela Rosan. A fatura abre no Conta Azul, em outra aba.</p>
      </Card>
    </>
  );
}

const FEED_TONE: Record<string, string> = { "Pendências": "bg-amber-50 text-amber-900", "Relatórios": "bg-sky-50 text-sky-800", "Reuniões": "bg-indigo-50 text-indigo-800", "Compromissos": "bg-[#f1ece0] text-[#6E4E40]", "Mensalidade": "bg-emerald-50 text-emerald-800", "Fechamentos": "bg-slate-100 text-slate-700" };

export async function HistoricoView(c: ViewCtx) {
  const feed = await portalFeed(c.session, c.clientId, 80);
  const days: Array<{ key: string; items: typeof feed }> = [];
  for (const i of feed) {
    const key = i.at.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "long", year: "numeric" });
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(i); else days.push({ key, items: [i] });
  }
  return (
    <>
      <Title sub="Avisos informativos do que foi publicado ou atualizado, do mais recente ao mais antigo.">Notificações</Title>
      {feed.length === 0 ? <Empty>Nenhuma atividade ainda.</Empty> : (
        <div className="space-y-5">
          {days.map((d) => (
            <section key={d.key}>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">{d.key}</h2>
              <Card><ul className="divide-y divide-slate-100">{d.items.map((i, k) => <li key={k} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm"><span className="min-w-0"><Link href={`${c.base}${i.href}`} className="font-medium text-[#071938] hover:underline">{i.title}</Link>{i.detail && <span className="block text-slate-600">{i.detail}</span>}<span className="block text-xs text-slate-500">{i.at.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}</span></span><Pill tone={FEED_TONE[i.type] ?? "bg-slate-100 text-slate-700"}>{i.type}</Pill></li>)}</ul></Card>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

type PMeeting = Awaited<ReturnType<typeof portalMeetings>>["upcoming"][number];
const MEET_TONE: Record<string, string> = { AGENDADA: "bg-sky-50 text-sky-800", REAGENDADA: "bg-amber-50 text-amber-900", REALIZADA: "bg-emerald-50 text-emerald-800", CANCELADA: "bg-slate-100 text-slate-600" };
const TASK_TONE: Record<string, string> = { PENDENTE: "bg-amber-50 text-amber-900", EM_ANDAMENTO: "bg-sky-50 text-sky-800", CONCLUIDA: "bg-emerald-50 text-emerald-800", ATRASADA: "bg-red-50 text-red-800", CANCELADA: "bg-slate-100 text-slate-600" };

function MeetingCard({ m, highlight }: { m: PMeeting; highlight?: boolean }) {
  return (
    <article className={cx("rounded-2xl border bg-white p-5", highlight ? "border-[#071938]" : "border-[#e8e6e1]")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><h3 className="font-semibold text-[#071938]">{m.title}</h3><p className="mt-0.5 text-sm text-slate-600">{day(m.date)} às {m.startTime}{m.endTime ? ` até ${m.endTime}` : ""} · {m.format === "ONLINE" ? "Online" : "Presencial"}</p></div>
        <Pill tone={MEET_TONE[m.status] ?? "bg-slate-100 text-slate-700"}>{MEETING_STATUS[m.status as MeetingStatus]}</Pill>
      </div>
      {m.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{m.description}</p>}
      {m.location && <p className="mt-2 text-sm text-slate-700">Local: {m.location}</p>}
      {m.link && ["AGENDADA", "REAGENDADA"].includes(m.status) && <a href={m.link} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-lg bg-[#0d2147] px-4 py-2 text-sm font-medium text-white">Acessar reunião</a>}
    </article>
  );
}

export async function ReunioesView(c: ViewCtx) {
  const m = await portalMeetings(c.session, c.clientId);
  return (
    <>
      <Title sub="Os encontros combinados com a Rosan.">Reuniões</Title>
      <h2 className="mb-3 text-sm font-semibold text-[#071938]">Próximas</h2>
      {m.upcoming.length === 0 ? <Empty>No momento, não há reuniões agendadas.</Empty> : <div className="space-y-3">{m.upcoming.map((x) => <MeetingCard key={x.id} m={x} highlight={x.id === m.next?.id} />)}</div>}
      {m.history.length > 0 && (<><h2 className="mb-3 mt-8 text-sm font-semibold text-[#071938]">Histórico</h2><div className="space-y-3">{m.history.map((x) => <MeetingCard key={x.id} m={x} />)}</div></>)}
    </>
  );
}

async function CommitmentsBlock(c: ViewCtx) {
  const r = await portalCommitments(c.session, c.clientId);
  return (
    <>
      {r.groups.length === 0 ? <Empty>Quando houver combinados registrados nas reuniões, eles aparecem aqui.</Empty> : (
        <div className="space-y-6">
          {r.groups.map((g) => (
            <Card key={g.minuteId} title={`${g.title} · ${day(g.date)}`}>
              {g.agreements.length > 0 && (<><h3 className="mb-2 text-sm font-semibold text-[#071938]">O que ficou combinado</h3><ul className="mb-5 list-disc space-y-1 pl-5 text-sm text-slate-700">{g.agreements.map((a) => <li key={a.id}>{a.description}</li>)}</ul></>)}
              {g.actions.length > 0 && (
                <>
                  <h3 className="mb-2 text-sm font-semibold text-[#071938]">Suas ações</h3>
                  <ul className="space-y-3">
                    {g.actions.map((t) => (
                      <li key={t.id} className="rounded-xl border border-[#e8e6e1] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-medium text-[#071938]">{t.title}</p><Pill tone={TASK_TONE[t.status] ?? "bg-slate-100 text-slate-700"}>{t.statusLabel}</Pill></div>
                        {t.description && <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{t.description}</p>}
                        <p className="mt-1 text-xs text-slate-500">Prazo: {day(t.dueOn)} · origem: reunião</p>
                        {t.declared && t.status !== "CONCLUIDA" && <p className="mt-2 text-xs text-indigo-800">Você informou que concluiu. A Rosan vai conferir.</p>}
                        {!c.readOnly && !t.declared && !["CONCLUIDA", "CANCELADA"].includes(t.status) && <DeclareButton clientId={c.clientId} taskId={t.id} />}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

export async function CompromissosView(c: ViewCtx) {
  return (
    <>
      <Title sub="O que foi combinado nas reuniões e o que cabe a cada um.">Combinados e compromissos</Title>
      <CommitmentsBlock {...c} />
    </>
  );
}

