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
  { slug: "", label: "Início" },
  { slug: "pendencias", label: "Pendências e acompanhamento" },
  { slug: "reunioes", label: "Reuniões" },
  { slug: "compromissos", label: "Combinados" },
  { slug: "dashboard", label: "Dashboard financeiro" },
  { slug: "relatorios", label: "Relatórios" },
  { slug: "mensalidades", label: "Mensalidades" },
  { slug: "historico", label: "Notificações" },
] as const;

const brl = (n: number | null) => (n === null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const day = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");
const dt = (d: Date | null) => (d ? d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—");
const dday = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

const PAY_TONE: Record<PaymentSituation, string> = { EM_DIA: "bg-emerald-50 text-emerald-800", PAGAMENTO_CONFIRMADO: "bg-emerald-50 text-emerald-800", AGUARDANDO_PAGAMENTO: "bg-amber-50 text-amber-900", EM_ATRASO: "bg-red-50 text-red-800", SEM_MENSALIDADE: "bg-slate-100 text-slate-700" };
const REQ_TONE: Record<string, string> = { PUBLICADA: "bg-amber-50 text-amber-900", EM_ANALISE: "bg-sky-50 text-sky-800", CLIENTE_INFORMOU_ENVIO: "bg-indigo-50 text-indigo-800", AGUARDANDO_CLIENTE: "bg-amber-50 text-amber-900", CONCLUIDA: "bg-emerald-50 text-emerald-800", CANCELADA: "bg-slate-100 text-slate-600" };

export const Pill = ({ tone, children }: { tone: string; children: ReactNode }) => <span className={cx("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", tone)}>{children}</span>;
const Card = ({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="rounded-2xl border border-[#D2B37D]/40 bg-white">
    {title && <header className="flex items-center justify-between gap-3 border-b border-[#D2B37D]/30 px-5 py-3.5"><h2 className="text-[15px] font-semibold text-[#071938]">{title}</h2>{action}</header>}
    <div className="p-5">{children}</div>
  </section>
);
const Title = ({ children, sub }: { children: ReactNode; sub?: string }) => <header className="mb-5"><h1 className="text-xl font-semibold text-[#071938]">{children}</h1>{sub && <p className="mt-1 text-sm text-slate-600">{sub}</p>}</header>;
const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-xl bg-[#f6f3ee] p-5 text-center text-sm text-slate-600">{children}</p>;
const Flash = ({ f }: { f?: ViewCtx["flash"] }) => (f?.ok ? <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{f.ok}</p> : f?.erro ? <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{f.erro}</p> : null);

export function PortalMenu({ base, current, extra }: { base: string; current: string; extra?: string }) {
  return (
    <nav aria-label="Menu do portal" className="mb-6 flex gap-1 overflow-x-auto border-b border-[#D2B37D]/40">
      {PORTAL_SECTIONS.map((s) => {
        const href = `${base}${s.slug ? `/${s.slug}` : ""}${extra ?? ""}`;
        const on = s.slug === current;
        return <Link key={s.slug} href={href} aria-current={on ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm", on ? "border-[#071938] font-medium text-[#071938]" : "border-transparent text-slate-500 hover:text-[#071938]")}>{s.label}</Link>;
      })}
    </nav>
  );
}

export async function HomeView(c: ViewCtx) {
  const h = await portalHome(c.session, c.clientId);
  const f = h.finance;
  return (
    <>
      <Title sub={ATTENDANCE_LABEL[h.client.status] ?? undefined}>Olá! Este é o seu acompanhamento</Title>
      {h.needsAnswer.length > 0 && (
        <Link href={`${c.base}/pendencias`} className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-[#071938] p-5 text-white">
          <div><p className="font-semibold">{h.needsAnswer.length === 1 ? "Você tem 1 pendência para acompanhar" : `Você tem ${h.needsAnswer.length} pendências para acompanhar`}</p><p className="mt-0.5 text-sm text-white/70">Veja o que precisa ser feito e por qual canal enviar o retorno.</p></div>
          <span className="rounded-lg bg-[#D2B37D] px-3 py-1.5 text-sm font-medium text-[#071938]">Ver</span>
        </Link>
      )}
      <HomeAttention {...c} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><p className="text-xs text-slate-500">Mensalidade</p><p className="mt-1 text-xl font-semibold tabular-nums text-[#071938]">{brl(f.monthlyFee)}</p><p className="mt-1 text-xs text-slate-500">{f.billingDay ? `Vence todo dia ${f.billingDay}` : "Vencimento não informado"}</p><div className="mt-2"><Pill tone={PAY_TONE[f.situation]}>{PAYMENT_LABEL[f.situation]}</Pill></div>{f.currentInvoiceUrl && f.situation !== "PAGAMENTO_CONFIRMADO" && <a href={f.currentInvoiceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-medium text-[#6E4E40] underline">Abrir fatura</a>}<Link href={`${c.base}/mensalidades`} className="mt-2 block text-xs text-slate-500 hover:underline">Ver histórico</Link></Card>
        <Link href={`${c.base}/pendencias`} className="block"><Card><p className="text-xs text-slate-500">Pendências</p><p className="mt-1 text-xl font-semibold tabular-nums text-[#071938]">{h.openCount} em aberto</p><p className="mt-1 text-xs text-slate-500">{h.inAnalysis.length} em análise pela Rosan</p><p className="mt-2 text-xs text-slate-500">{h.needsAnswer.length > 0 ? `${h.needsAnswer.length} precisam da sua atenção` : "Nada precisa da sua atenção"}</p></Card></Link>
        <Link href={`${c.base}/dashboard`} className="block"><Card><p className="text-xs text-slate-500">Dashboard financeiro</p><p className="mt-1 text-base font-semibold text-[#071938]">{h.lastClosing ? `Fechamento de ${competenceLabel(h.lastClosing.competence)}` : "Em implantação"}</p><p className="mt-2 text-xs text-slate-500">{h.lastClosing ? "Disponível" : "Aguardando o primeiro fechamento mensal"}</p></Card></Link>
        <Link href={`${c.base}/relatorios`} className="block"><Card><p className="text-xs text-slate-500">Relatórios</p><p className="mt-1 text-xl font-semibold tabular-nums text-[#071938]">{h.reportCount} publicado{h.reportCount === 1 ? "" : "s"}</p><p className="mt-2 text-xs text-slate-500">{h.latestReports[0] ? `Mais recente: ${competenceLabel(h.latestReports[0].competence)}` : "Nenhum ainda"}</p></Card></Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Pendências recentes" action={<Link href={`${c.base}/pendencias`} className="text-sm text-[#6E4E40] hover:underline">Ver todas</Link>}>
          {h.recent.length === 0 ? <Empty>Nenhuma pendência por enquanto.</Empty> : <ul className="divide-y divide-slate-100">{h.recent.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="font-medium text-[#071938]">{r.title}</span><Pill tone={REQ_TONE[r.status] ?? "bg-slate-100 text-slate-700"}>{REQUEST_STATUS[r.status as RequestStatus]}</Pill></li>)}</ul>}
        </Card>
        <Card title="Últimas atualizações" action={<Link href={`${c.base}/historico`} className="text-sm text-[#6E4E40] hover:underline">Ver todas</Link>}>
          {h.feed.length === 0 ? <Empty>Nenhuma novidade por enquanto.</Empty> : <ul className="divide-y divide-slate-100">{h.feed.map((i, k) => <li key={k} className="py-2.5 text-sm"><Link href={`${c.base}${i.href}`} className="font-medium text-[#071938] hover:underline">{i.title}</Link><span className="block text-xs text-slate-500">{dt(i.at)}</span></li>)}</ul>}
        </Card>
        <Card title="Relatórios disponibilizados recentemente" action={<Link href={`${c.base}/relatorios`} className="text-sm text-[#6E4E40] hover:underline">Ver todos</Link>}>
          {h.latestReports.length === 0 ? <Empty>Os relatórios aparecem aqui assim que forem publicados.</Empty> : (
            <ul className="divide-y divide-slate-100">{h.latestReports.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span><span className="font-medium text-[#071938]">{REPORT_TYPE[r.type as ReportType]}</span><span className="block text-xs text-slate-500">{competenceLabel(r.competence)}</span></span><a href={c.fileHref(r.id)} className="text-[#6E4E40] hover:underline">Abrir</a></li>)}</ul>
          )}
        </Card>
      </div>
    </>
  );
}

export async function PendenciasView(c: ViewCtx) {
  const list = await portalRequests(c.session, c.clientId);
  const active = list.filter((r) => !["CONCLUIDA", "CANCELADA"].includes(r.status));
  const closed = list.filter((r) => ["CONCLUIDA", "CANCELADA"].includes(r.status));
  const item = (r: (typeof list)[number]) => (
    <details key={r.id} open={r.status === "PUBLICADA"} className="group rounded-2xl border border-[#D2B37D]/40 bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-5 py-4">
        <div className="min-w-0"><p className="font-semibold text-[#071938]">{r.title}</p><p className="text-xs text-slate-500">{r.code} · {REQUEST_KIND[r.kind as keyof typeof REQUEST_KIND]}{r.category ? ` · ${r.category}` : ""} · publicada em {dt(r.publishedAt)}{r.dueOn ? ` · prazo ${day(dday(r.dueOn))}` : ""}</p></div>
        <Pill tone={REQ_TONE[r.status] ?? "bg-slate-100 text-slate-700"}>{REQUEST_STATUS[r.status as RequestStatus]}</Pill>
      </summary>
      <div className="space-y-4 border-t border-[#D2B37D]/30 px-5 py-4">
        <p className="whitespace-pre-line text-sm text-slate-700">{r.description}</p>
        {(r.orientation || r.channel) && (
          <div className="rounded-xl bg-[#f6f3ee] p-4 text-sm">
            {r.orientation && <p><span className="font-medium text-[#071938]">O que fazer: </span><span className="whitespace-pre-line text-slate-700">{r.orientation}</span></p>}
            {r.channel && <p className={r.orientation ? "mt-1.5" : ""}><span className="font-medium text-[#071938]">Envie o retorno por: </span><span className="text-slate-700">{REQUEST_CHANNEL[r.channel as RequestChannel]}</span></p>}
            <p className="mt-1.5 text-xs text-slate-500">A Rosan atualiza o andamento aqui depois de analisar o seu retorno.</p>
          </div>
        )}
        {r.events.length > 0 && (
          <ol className="space-y-2 border-l-2 border-[#D2B37D]/50 pl-4">
            {r.events.map((e) => (
              <li key={e.id} className="text-sm"><p className="font-medium text-[#071938]">{e.kind === "PUBLICADA" ? "Publicada" : e.kind === "EDITADA" ? "Atualizada" : e.toStatus ? REQUEST_STATUS[e.toStatus as RequestStatus] : "Atualização"}</p><p className="text-xs text-slate-500">{dt(e.createdAt)}</p>{e.body && e.kind !== "PUBLICADA" && <p className="whitespace-pre-line text-slate-700">{e.body}</p>}</li>
            ))}
          </ol>
        )}
      </div>
    </details>
  );
  return (
    <>
      <Title sub="O que a Rosan precisa de você e o andamento de cada pendência.">Pendências e acompanhamento</Title>
      {list.length === 0 ? <Empty>Nenhuma pendência por enquanto. Quando houver algo para você, aparece aqui e você recebe um e-mail.</Empty> : (
        <div className="space-y-3">
          {active.length === 0 && <Empty>Nada em aberto. Tudo em dia!</Empty>}
          {active.length > 0 && (
            <PortalResponder
              clientId={c.clientId}
              clientName={c.session.clients.find((x) => x.id === c.clientId)?.name ?? "Empresa"}
              readOnly={!!c.readOnly}
              requests={active.map((r): PRequest => ({ id: r.id, code: r.code, kind: r.kind, title: r.title, description: r.description, orientation: r.orientation, status: r.status, amount: r.amount, occurredOn: dday(r.occurredOn), bank: r.bank, questions: r.questions.map((q) => ({ ...q, answers: q.answers.map((a) => ({ round: a.round, body: a.body, status: a.status })) })) }))}
            />
          )}
          {active.length > 0 && <h2 className="pt-4 text-lg font-semibold text-[#071938]">Acompanhamento</h2>}
          {active.map(item)}
          {closed.length > 0 && <details className="pt-2"><summary className="cursor-pointer text-sm text-slate-500">Concluídas e canceladas ({closed.length})</summary><div className="mt-3 space-y-3">{closed.map(item)}</div></details>}
        </div>
      )}
    </>
  );
}

export async function DashboardView(c: ViewCtx) {
  const closings = await portalClosings(c.session, c.clientId);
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
                    <a href={c.fileHref(r.id)} className="rounded-lg border border-[#071938]/30 px-3 py-1.5 text-[#071938] hover:bg-[#f6f3ee]">Abrir ou baixar</a>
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

export async function HistoricoView(c: ViewCtx) {
  const feed = await portalFeed(c.session, c.clientId, 60);
  return (
    <>
      <Title sub="Avisos informativos do que foi publicado ou atualizado, do mais recente ao mais antigo.">Notificações</Title>
      {feed.length === 0 ? <Empty>Nenhuma atividade ainda.</Empty> : (
        <Card><ul className="divide-y divide-slate-100">{feed.map((i, k) => <li key={k} className="py-3 text-sm"><Link href={`${c.base}${i.href}`} className="font-medium text-[#071938] hover:underline">{i.title}</Link>{i.detail && <p className="text-slate-600">{i.detail}</p>}<p className="text-xs text-slate-500">{dt(i.at)}</p></li>)}</ul></Card>
      )}
    </>
  );
}


type PMeeting = Awaited<ReturnType<typeof portalMeetings>>["upcoming"][number];
const MEET_TONE: Record<string, string> = { AGENDADA: "bg-sky-50 text-sky-800", REAGENDADA: "bg-amber-50 text-amber-900", REALIZADA: "bg-emerald-50 text-emerald-800", CANCELADA: "bg-slate-100 text-slate-600" };
const TASK_TONE: Record<string, string> = { PENDENTE: "bg-amber-50 text-amber-900", EM_ANDAMENTO: "bg-sky-50 text-sky-800", CONCLUIDA: "bg-emerald-50 text-emerald-800", ATRASADA: "bg-red-50 text-red-800", CANCELADA: "bg-slate-100 text-slate-600" };

function MeetingCard({ m, highlight }: { m: PMeeting; highlight?: boolean }) {
  return (
    <article className={cx("rounded-2xl border bg-white p-5", highlight ? "border-[#071938]" : "border-[#D2B37D]/40")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><h3 className="font-semibold text-[#071938]">{m.title}</h3><p className="mt-0.5 text-sm text-slate-600">{day(m.date)} às {m.startTime}{m.endTime ? ` até ${m.endTime}` : ""} · {m.format === "ONLINE" ? "Online" : "Presencial"}</p></div>
        <Pill tone={MEET_TONE[m.status] ?? "bg-slate-100 text-slate-700"}>{MEETING_STATUS[m.status as MeetingStatus]}</Pill>
      </div>
      {m.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{m.description}</p>}
      {m.location && <p className="mt-2 text-sm text-slate-700">Local: {m.location}</p>}
      {m.link && ["AGENDADA", "REAGENDADA"].includes(m.status) && <a href={m.link} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-lg bg-[#071938] px-4 py-2 text-sm font-medium text-white">Acessar reunião</a>}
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

export async function CompromissosView(c: ViewCtx) {
  const r = await portalCommitments(c.session, c.clientId);
  return (
    <>
      <Title sub="O que foi combinado nas reuniões e o que cabe a cada um.">Combinados e compromissos</Title>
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
                      <li key={t.id} className="rounded-xl border border-[#D2B37D]/40 p-4">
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

/** Bloco do Início: próxima reunião e compromissos que pedem atenção. */
export async function HomeAttention(c: ViewCtx) {
  const [m, k] = await Promise.all([portalMeetings(c.session, c.clientId), portalCommitments(c.session, c.clientId)]);
  if (!m.next && k.pending === 0) return null;
  return (
    <div className="mb-6 grid gap-4 sm:grid-cols-2">
      {m.next && <Link href={`${c.base}/reunioes`} className="block"><Card><p className="text-xs text-slate-500">Próxima reunião</p><p className="mt-1 font-semibold text-[#071938]">{m.next.title}</p><p className="text-sm text-slate-600">{day(m.next.date)} às {m.next.startTime}</p></Card></Link>}
      {k.pending > 0 && <Link href={`${c.base}/compromissos`} className="block"><Card><p className="text-xs text-slate-500">Seus compromissos</p><p className="mt-1 font-semibold text-[#071938]">{k.pending === 1 ? "1 ação combinada em aberto" : `${k.pending} ações combinadas em aberto`}</p><p className="text-sm text-slate-600">{k.soon > 0 ? `${k.soon} com prazo próximo` : "Veja os prazos"}</p></Card></Link>}
    </div>
  );
}
