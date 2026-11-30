import Link from "next/link";
import { redirect } from "next/navigation";
import { HUB_AREAS } from "@/domain/estrutura-hub";
import { can } from "@/domain/permissions";
import { requireActor } from "@/server/context";
import { structureOverview } from "@/server/services/structure";
import { attentionItems, inventorySummary, recentActivity } from "@/server/services/inventory";
import { KINDS, type Kind } from "@/domain/inventory";
import { Empty, Flash, ImplBadge, Progress, SectionHeader, StatCard, ValBadge, fmtDate } from "@/components/estrutura-ui";
import { cx } from "@/lib/ui";

export const metadata = { title: "Estrutura da Rosan" };

const TONE: Record<string, string> = {
  rose: "bg-pastel-rose", lav: "bg-pastel-lav", yel: "bg-pastel-yel", sage: "bg-pastel-sage", sky: "bg-pastel-sky", sand: "bg-pastel-sand",
};

type SP = Record<string, string | undefined>;

export default async function EstruturaPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const actor = await requireActor();
  if (!can(actor, "templates.manage")) redirect("/biblioteca");
  const [map, sum, attention, activity] = await Promise.all([structureOverview(actor), inventorySummary(actor), attentionItems(actor, 6), recentActivity(actor, 8)]);
  const pct = sum.total ? Math.round((sum.implementados / sum.total) * 100) : 0;
  const validatedPct = sum.total ? Math.round((sum.aprovados / sum.total) * 100) : 0;
  const pendencias = sum.parciais + sum.pendentes + sum.revisao;
  const quick: Array<[string, string, string]> = [
    ["Áreas da empresa", "Cards por departamento", "/estrutura/areas"],
    ["Processos e POPs", "Biblioteca e passo a passo", "/estrutura/processos"],
    ["Documentos e modelos", "Links, planilhas e contratos", "/estrutura/documentos"],
    ["Jornadas de clientes", "Do contato ao encerramento", "/estrutura/jornadas"],
    ["Auditoria e validação", "Fila do que falta validar", "/estrutura/auditoria"],
    ["Melhorias", "Pendências e sugestões", "/estrutura/melhorias"],
  ];

  return (
    <>
      <SectionHeader title="Estrutura da Rosan" description="Tudo o que existe na empresa em um só lugar: áreas, processos, jornadas e documentos. Aqui você valida, completa e acompanha. Nada daqui altera os módulos atuais." />
      <Flash ok={sp.ok} erro={sp.erro} />

      {sum.total === 0 ? (
        <Empty title="O levantamento ainda não foi feito">
          Use “Atualizar levantamento” no topo da página para a Central ler o que já existe. O levantamento só lê: não altera nem apaga nada.
        </Empty>
      ) : (
        <>
          <section className="card mb-5 p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-brand-900">Completude geral da estrutura</h2>
                <p className="mt-0.5 text-xs text-slate-500">{sum.implementados} de {sum.total} itens implementados · {sum.aprovados} aprovados por você ({validatedPct}%)</p>
              </div>
              <p className="text-3xl font-semibold tabular-nums text-brand-900">{pct}%</p>
            </div>
            <div className="mt-3"><Progress pct={pct} label="Completude geral" /></div>
            <p className="mt-3 text-xs text-slate-400">Último levantamento: {fmtDate(sum.surveyedAt)}. A completude conta itens que já existem e têm conteúdo na Central.</p>
          </section>

          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Áreas" value={sum.areas} href="/estrutura/areas" />
            <StatCard label="Processos" value={sum.processos} href="/estrutura/processos?kind=PROCESSO" />
            <StatCard label="POPs" value={sum.pops} href="/estrutura/processos?kind=POP" />
            <StatCard label="Jornadas" value={sum.jornadas} href="/estrutura/jornadas" />
            <StatCard label="Documentos" value={sum.documentos} href="/estrutura/documentos" />
            <StatCard label="Aguardando validação" value={sum.aguardando} href="/estrutura/auditoria?validation=AGUARDANDO_VALIDACAO" />
          </div>

          <div className="mb-5 grid gap-4 lg:grid-cols-5">
            <section className="card lg:col-span-3">
              <header className="flex items-center justify-between border-b border-hair px-5 py-3.5">
                <div><h2 className="text-[15px] font-semibold text-brand-900">Precisam da sua atenção</h2><p className="text-xs text-slate-500">{pendencias} itens parciais, pendentes ou para revisar · {sum.duplicados} possíveis duplicidades</p></div>
                <Link href="/estrutura/melhorias" className="text-sm text-brand-700 hover:underline">Ver todas</Link>
              </header>
              {attention.length === 0 ? <p className="p-5 text-sm text-slate-500">Nenhum item reprovado, duplicado ou com ajustes pendentes.</p> : (
                <ul className="divide-y divide-hair">
                  {attention.map((i) => (
                    <li key={i.id}>
                      <Link href={`/estrutura/item/${i.id}`} className="flex items-start gap-3 px-5 py-3 transition hover:bg-slate-50/70">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-brand-900">{i.name}</p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">{KINDS[i.kind as Kind]}{i.area ? ` · ${i.area}` : ""}{i.autoPendencies ? ` · ${i.autoPendencies.split("\n")[0]}` : ""}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1"><ImplBadge v={i.implStatus} />{i.validation !== "AGUARDANDO_VALIDACAO" && <ValBadge v={i.validation} />}</div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card lg:col-span-2">
              <header className="border-b border-hair px-5 py-3.5"><h2 className="text-[15px] font-semibold text-brand-900">Atividades recentes</h2><p className="text-xs text-slate-500">Levantamentos, validações e cadastros</p></header>
              {activity.length === 0 ? <p className="p-5 text-sm text-slate-500">Ainda sem atividades. Elas aparecem aqui quando você validar ou cadastrar itens.</p> : (
                <ul className="divide-y divide-hair">
                  {activity.map((a) => (
                    <li key={a.id} className="px-5 py-3">
                      <p className="text-sm text-slate-700">{a.summary}</p>
                      <p className="mt-0.5 text-xs text-slate-400">{a.actor?.name ?? "Sistema"} · {fmtDate(a.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="mb-6">
            <h2 className="mb-3 text-sm font-semibold text-brand-900">Acesso rápido</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {quick.map(([t, d, href]) => (
                <Link key={href} href={href} className="card p-4 transition hover:border-brand-300"><p className="text-sm font-medium text-brand-900">{t}</p><p className="mt-0.5 text-xs text-slate-500">{d}</p></Link>
              ))}
            </div>
          </section>
        </>
      )}

      <details className="group mb-6">
        <summary className="mb-3 flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-brand-900">
          <span>O que um BPO precisa ter · {map.flatMap((a) => a.items).filter((i) => i.status === "VALIDADO").length} de {map.flatMap((a) => a.items).length} validados</span>
          <span className="text-xs font-normal text-slate-400 group-open:hidden">Abrir</span><span className="hidden text-xs font-normal text-slate-400 group-open:inline">Fechar</span>
        </summary>
      <div className="grid gap-4 lg:grid-cols-2">
        {HUB_AREAS.map((h) => {
          const parts = map.filter((a) => h.mapIds.includes(a.id));
          const its = parts.flatMap((a) => a.items);
          const done = its.filter((i) => i.status === "VALIDADO").length;
          const p = its.length ? Math.round((done / its.length) * 100) : 0;
          const todo = its.filter((i) => i.status !== "VALIDADO").slice(0, 4);
          return (
            <section key={h.id} className="card overflow-hidden">
              <div className={cx("flex items-start gap-3 p-4", TONE[h.tone])}>
                <span className="text-2xl" aria-hidden>{h.emoji}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-brand-900">{h.title}</h2>
                  <p className="mt-0.5 text-sm text-slate-600">{h.desc}</p>
                </div>
              </div>
              <div className="space-y-3 p-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500"><span>{done} de {its.length} validados</span><span>{p}%</span></div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${p}%` }} /></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {h.links.map((l) => <Link key={l.href + l.label} href={l.href} className="rounded-full border border-hair bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-brand-300">{l.label}</Link>)}
                </div>
                {todo.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-slate-500">Próximos a revisar</p>
                    <ul className="mt-1 space-y-0.5 text-sm text-slate-700">
                      {todo.map((i) => <li key={i.key} className="truncate">{i.status === "AJUSTAR" ? "✏️" : "⏳"} {i.title}</li>)}
                    </ul>
                  </div>
                )}
                <Link href={`/biblioteca?secao=visao#${parts[0]?.id ?? ""}`} className="btn-secondary btn-sm inline-block">Ver todos os itens, validar e acrescentar</Link>
              </div>
            </section>
          );
        })}
      </div>
      </details>
    </>
  );
}
