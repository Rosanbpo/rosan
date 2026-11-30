import Link from "next/link";
import { Search } from "lucide-react";
import { Flash, ImplBadge, SectionHeader } from "@/components/estrutura-ui";
import { createItemAction } from "@/app/actions/estrutura";
import { DOC_ICON, DOC_TYPES, docType, type DocType } from "@/lib/estrutura-docs";
import { requireActor } from "@/server/context";
import { listInventory } from "@/server/services/inventory";

export const metadata = { title: "Documentos e modelos" };
type SP = Record<string, string | undefined>;

export default async function DocumentosPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const actor = await requireActor();
  const all = await listInventory(actor, { kinds: ["DOCUMENTO", "MODELO", "LINK"] });
  const rows = (await listInventory(actor, { kinds: ["DOCUMENTO", "MODELO", "LINK"], q: sp.q, area: sp.area })).map((r) => ({ ...r, type: docType(r.category, r.sourceHref) })).filter((r) => !sp.tipo || r.type === sp.tipo);
  const areas = [...new Set(all.map((r) => r.area).filter((a): a is string => !!a))].sort();
  const groups = DOC_TYPES.map((t) => [t, rows.filter((r) => r.type === t)] as const).filter(([, l]) => l.length > 0);
  const from = "/estrutura/documentos";
  return (
    <>
      <SectionHeader title="Documentos e modelos" description="Contratos, propostas, planilhas, apresentações, vídeos e formulários padrão. Cadastre o link e o documento fica a um clique, sem copiar nada para a Central." />
      <Flash ok={sp.ok} erro={sp.erro} />

      <details id="novo" open={sp.novo === "1"} className="card mb-4 p-4">
        <summary className="cursor-pointer text-sm font-medium text-brand-900">Cadastrar link de documento</summary>
        <form action={createItemAction} className="mt-3 grid gap-3 md:grid-cols-2">
          <input type="hidden" name="voltar" value={from} />
          <input type="hidden" name="kind" value="DOCUMENTO" />
          <input type="hidden" name="implStatus" value="IMPLEMENTADO" />
          <label className="text-sm">Nome<input name="name" required minLength={3} className="input mt-1" placeholder="Ex.: Modelo de proposta comercial" /></label>
          <label className="text-sm">Tipo<select name="category" className="input mt-1" defaultValue="">{<option value="">Identificar pelo link</option>}{DOC_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="text-sm md:col-span-2">Descrição<textarea name="description" rows={2} className="input mt-1" placeholder="Para que serve e quando usar" /></label>
          <label className="text-sm">Área relacionada<input name="area" className="input mt-1" placeholder="Ex.: Comercial" list="areas-doc" /><datalist id="areas-doc">{areas.map((a) => <option key={a} value={a} />)}</datalist></label>
          <label className="text-sm">Link (Drive, Canva, YouTube, Forms…)<input name="sourceHref" required placeholder="https://" className="input mt-1" /></label>
          <div><button type="submit" className="btn-primary">Cadastrar documento</button></div>
        </form>
      </details>

      <form action="/estrutura/documentos" className="card mb-5 flex flex-wrap items-end gap-2 p-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Buscar documento ou modelo" aria-label="Buscar documento" className="input w-full pl-9 text-sm" />
        </div>
        <label className="text-xs text-slate-500">Tipo<select name="tipo" defaultValue={sp.tipo ?? ""} className="input mt-1 text-sm"><option value="">Todos</option>{DOC_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="text-xs text-slate-500">Área<select name="area" defaultValue={sp.area ?? ""} className="input mt-1 text-sm"><option value="">Todas</option>{areas.map((a) => <option key={a}>{a}</option>)}</select></label>
        <button className="btn-secondary btn-sm">Filtrar</button>
      </form>

      {groups.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500">Nenhum documento encontrado. Cadastre o primeiro link acima ou atualize o levantamento.</div>
      ) : (
        <div className="space-y-6">
          {groups.map(([type, list]) => {
            const Icon = DOC_ICON[type as DocType];
            return (
              <section key={type}>
                <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-brand-900"><Icon className="h-4 w-4 text-brand-700" aria-hidden />{type}<span className="text-xs font-normal text-slate-400">{list.length}</span></h2>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((d) => {
                    const ext = d.sourceHref?.startsWith("http");
                    return (
                      <article key={d.id} className="card flex flex-col gap-2 p-4">
                        <div className="flex items-start gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
                          <div className="min-w-0"><Link href={`/estrutura/item/${d.id}`} className="block truncate text-sm font-semibold text-brand-900 hover:underline">{d.name}</Link><p className="text-xs text-slate-500">{d.area ?? "Sem área"}{d.manual ? " · cadastro manual" : d.sourceModule ? ` · ${d.sourceModule}` : ""}</p></div>
                        </div>
                        <p className="line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">{d.description ?? "Sem descrição."}</p>
                        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                          <ImplBadge v={d.implStatus} />
                          {d.sourceHref ? (ext ? <a href={d.sourceHref} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">Abrir ↗</a> : <Link href={d.sourceHref} className="btn-secondary btn-sm">Abrir</Link>) : <span className="text-xs text-slate-400">Sem link</span>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
