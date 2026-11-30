import Link from "next/link";
import { Download, Plus, Upload } from "lucide-react";
import { CLIENT_STATUSES, CLIENT_STATUS_LABEL, STAGE_LABEL, type JourneyStage } from "@/domain/enums";
import { can } from "@/domain/permissions";
import { EmptyState, PageHeader, Pagination } from "@/components/ui/layout";
import { ClientStatusBadge } from "@/components/ui/badges";
import { Select } from "@/components/filter-select";
import { fmtCnpj, fmtMoney } from "@/lib/format";
import { requireActor } from "@/server/context";
import { clientCounts, listClients } from "@/server/services/clients";
import { oneOf, pageOf, str } from "@/server/page-utils";
import { clientsWithLogo } from "@/server/services/client-logo";

export const metadata = { title: "Clientes" };

type SP = Record<string, string | string[] | undefined>;

export default async function ClientsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requireActor();
  const sp = await searchParams;
  const archived = str(sp, "arquivados") === "1";
  const service = oneOf(str(sp, "servico"), ["BPO_FINANCEIRO", "CONSULTORIA_PF"] as const);
  const counts = await clientCounts(actor);
  const result = await listClients(actor, {
    service,
    q: str(sp, "q"),
    status: oneOf(str(sp, "status"), CLIENT_STATUSES),
    archived,
    page: pageOf(sp),
  });
  const logos = await clientsWithLogo(actor, result.rows.map((r) => r.id));
  const manage = can(actor, "clients.manage");
  const showFee = can(actor, "finance.view");
  return (
    <>
      <PageHeader
        title="Clientes"
        description={manage ? "Todos os clientes da empresa." : "Clientes aos quais você está vinculado."}
        actions={
          <div className="flex flex-wrap gap-2">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- download de arquivo */}
            <a href="/clientes/exportar" className="btn-secondary">
              <Download aria-hidden className="h-4 w-4" /> Exportar
            </a>
            {manage && (
              <>
                <Link href="/clientes/importar" className="btn-secondary">
                  <Upload aria-hidden className="h-4 w-4" /> Importar
                </Link>
                <Link href="/clientes/novo" className="btn-primary">
                  <Plus aria-hidden className="h-4 w-4" /> Novo cliente
                </Link>
              </>
            )}
          </div>
        }
      />
      <section aria-label="Resumo da carteira" className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-3xl bg-pastel-sage px-5 py-4"><p className="text-xs text-slate-600">Clientes ativos</p><p className="text-3xl font-light text-brand-900">{counts.active}</p><p className="text-xs text-slate-600">{counts.bpo} com BPO Financeiro</p></div>
        <div className="rounded-3xl bg-pastel-yel px-5 py-4"><p className="text-xs text-slate-600">Em implantação</p><p className="text-3xl font-light text-brand-900">{counts.onboarding}</p></div>
        <div className="rounded-3xl bg-pastel-lav px-5 py-4"><p className="text-xs text-slate-600">Consultoria PF</p><p className="text-3xl font-light text-brand-900">{counts.pf}</p></div>
      </section>
      <nav aria-label="Filtrar por serviço" className="mb-4 flex flex-wrap gap-1.5">
        {[{ k: undefined, l: "Todos", h: "/clientes" }, { k: "BPO_FINANCEIRO", l: "BPO Financeiro", h: "/clientes?servico=BPO_FINANCEIRO" }, { k: "CONSULTORIA_PF", l: "Consultoria PF", h: "/clientes?servico=CONSULTORIA_PF" }].map((t) => (
          <Link key={t.l} href={t.h} aria-current={service === t.k ? "page" : undefined} className={`rounded-full px-4 py-1.5 text-[13px] font-medium ${service === t.k ? "bg-brand-900 text-white" : "bg-white text-slate-600 hover:text-brand-900"}`}>{t.l}</Link>
        ))}
        {manage && <Link href="/rosan-life" className="rounded-full bg-white px-4 py-1.5 text-[13px] font-medium text-slate-600 hover:text-brand-900">Acompanhamento ROSAN LIFE</Link>}
      </nav>
      <form className="card mb-4 grid grid-cols-2 gap-3 p-4 md:grid-cols-5" aria-label="Filtros de clientes">
        {service && <input type="hidden" name="servico" value={service} />}
        <div className="col-span-2">
          <label htmlFor="f-q" className="label text-xs">
            Pesquisa
          </label>
          <input id="f-q" name="q" className="input" defaultValue={str(sp, "q")} placeholder="Nome, razão social ou CNPJ" />
        </div>
        <Select name="status" label="Status" value={str(sp, "status")} options={CLIENT_STATUSES.map((s) => ({ value: s, label: CLIENT_STATUS_LABEL[s] }))} />
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" name="arquivados" value="1" defaultChecked={archived} /> Ver arquivados
        </label>
        <div className="flex items-end gap-2">
          <button className="btn-primary" type="submit">
            Filtrar
          </button>
          <Link href="/clientes" className="btn-secondary">
            Limpar
          </Link>
        </div>
      </form>

      {result.total === 0 ? (
        <EmptyState
          title={archived ? "Nenhum cliente arquivado" : "Nenhum cliente encontrado"}
          description={manage ? "Cadastre o primeiro cliente para começar a organizar a operação." : "Peça a um administrador para vincular você aos clientes que atende."}
          action={manage && <Link href="/clientes/novo" className="btn-primary">Cadastrar cliente</Link>}
        />
      ) : (
        <div className="card">
          <div className="overflow-x-auto">
            <table className="table">
              <caption className="sr-only">Lista de clientes</caption>
              <thead>
                <tr>
                  <th scope="col">Cliente</th>
                  <th scope="col">Serviço</th>
                  <th scope="col">Situação</th>
                  <th scope="col">Etapa</th>
                  {showFee && (
                    <th scope="col" className="text-right">
                      Mensalidade
                    </th>
                  )}
                  <th scope="col">Responsável</th>
                  <th scope="col">Gestor</th>
                  <th scope="col" className="text-right">Abertas</th>
                  <th scope="col" className="text-right">Atrasadas</th>
                  <th scope="col" className="text-right">Pendências</th>
                  {manage && <th scope="col" className="text-right">No portal</th>}
                  <th scope="col">Última atividade</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        {logos.has(c.id) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={`/clientes/${c.id}/logo?v=${logos.get(c.id)}`} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain" />
                        ) : (
                          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-900 text-xs font-semibold text-gold">{c.tradeName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("")}</span>
                        )}
                        <div>
                          <Link href={`/clientes/${c.id}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">
                            {c.tradeName}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {c.legalName}
                            {c.cnpj && ` · ${fmtCnpj(c.cnpj)}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-slate-600">{c.serviceLines.map((l) => (l === "CONSULTORIA_PF" ? "Consultoria PF" : "BPO Financeiro")).join(", ") || "—"}</td>
                    <td>
                      <ClientStatusBadge status={c.status} />
                    </td>
                    <td>{c.journeyStage ? STAGE_LABEL[c.journeyStage as JourneyStage] : "—"}</td>
                    {showFee && <td className="text-right tabular-nums">{c.monthlyFee ? fmtMoney(Number(c.monthlyFee)) : "—"}</td>}
                    <td>{c.responsibleOperator?.name ?? "—"}</td>
                    <td>{c.manager?.name ?? "—"}</td>
                    <td className="text-right tabular-nums">{c._count.tasks}</td>
                    <td className={`text-right tabular-nums ${c.overdueCount ? "font-semibold text-red-700" : ""}`}>{c.overdueCount}</td>
                    <td className="text-right tabular-nums">{c._count.pendings}</td>
                    {manage && <td className="text-right tabular-nums">{c.portalOpen}</td>}
                    <td className="whitespace-nowrap text-xs text-slate-500">{c.lastActivity ? c.lastActivity.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-3">
            <Pagination total={result.total} page={result.page} pageSize={result.pageSize} searchParams={sp} basePath="/clientes" />
          </div>
        </div>
      )}
    </>
  );
}
