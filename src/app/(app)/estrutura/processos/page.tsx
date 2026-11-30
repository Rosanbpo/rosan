import Link from "next/link";
import { LayoutGrid, List, Search } from "lucide-react";
import { ProcessList } from "@/components/estrutura-process";
import { Flash, SectionHeader } from "@/components/estrutura-ui";
import { IMPL_STATUS, VALIDATION } from "@/domain/inventory";
import { cx } from "@/lib/ui";
import { requireActor } from "@/server/context";
import { listProcesses } from "@/server/services/inventory";

export const metadata = { title: "Processos e POPs" };
type SP = Record<string, string | undefined>;

export default async function ProcessosPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const actor = await requireActor();
  const view = sp.view === "cards" ? "cards" : "list";
  const [all, rows] = await Promise.all([listProcesses(actor), listProcesses(actor, { q: sp.q, area: sp.area, category: sp.categoria, impl: sp.impl, validation: sp.validation })]);
  const filtered = rows.filter((r) => !sp.kind || r.kind === sp.kind);
  const areas = [...new Set(all.map((r) => r.area).filter((a): a is string => !!a))].sort();
  const cats = [...new Set(all.map((r) => r.category).filter((a): a is string => !!a))].sort();
  const qs = (v: string) => { const p = new URLSearchParams(Object.entries(sp).filter(([k, x]) => x && k !== "view") as Array<[string, string]>); p.set("view", v); return `/estrutura/processos?${p}`; };
  const hasFilter = !!(sp.q || sp.area || sp.categoria || sp.impl || sp.validation || sp.kind);
  return (
    <>
      <SectionHeader title="Processos e POPs" description="A biblioteca do passo a passo da Rosan. Abra um processo para ver as etapas, o checklist e o resultado esperado sem sair da Central." />
      <Flash ok={sp.ok} erro={sp.erro} />
      <form action="/estrutura/processos" className="card mb-4 space-y-3 p-4">
        <input type="hidden" name="view" value={view} />
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Buscar processo ou POP pelo nome ou descrição" aria-label="Buscar processo" className="input w-full py-2.5 pl-9" />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-slate-500">Tipo<select name="kind" defaultValue={sp.kind ?? ""} className="input mt-1 text-sm"><option value="">Todos</option><option value="POP">POP</option><option value="PROCESSO">Processo</option></select></label>
          <label className="text-xs text-slate-500">Área<select name="area" defaultValue={sp.area ?? ""} className="input mt-1 text-sm"><option value="">Todas</option>{areas.map((a) => <option key={a}>{a}</option>)}</select></label>
          {cats.length > 0 && <label className="text-xs text-slate-500">Categoria<select name="categoria" defaultValue={sp.categoria ?? ""} className="input mt-1 text-sm"><option value="">Todas</option>{cats.map((a) => <option key={a}>{a}</option>)}</select></label>}
          <label className="text-xs text-slate-500">Situação<select name="impl" defaultValue={sp.impl ?? ""} className="input mt-1 text-sm"><option value="">Todas</option>{Object.entries(IMPL_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-xs text-slate-500">Validação<select name="validation" defaultValue={sp.validation ?? ""} className="input mt-1 text-sm"><option value="">Todas</option>{Object.entries(VALIDATION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <button className="btn-secondary btn-sm">Filtrar</button>
          {hasFilter && <Link href="/estrutura/processos" className="text-sm text-brand-700 hover:underline">Limpar</Link>}
          <div className="ml-auto flex overflow-hidden rounded-lg border border-hair" role="group" aria-label="Modo de exibição">
            {([["list", "Lista", List], ["cards", "Cards", LayoutGrid]] as const).map(([v, label, Icon]) => (
              <Link key={v} href={qs(v)} aria-label={label} aria-pressed={view === v} className={cx("flex items-center gap-1.5 px-3 py-1.5 text-sm", view === v ? "bg-brand-50 font-medium text-brand-900" : "text-slate-500 hover:bg-slate-50")}><Icon className="h-4 w-4" aria-hidden />{label}</Link>
            ))}
          </div>
        </div>
      </form>
      <p className="mb-2 text-xs text-slate-500">{filtered.length} de {all.length} processos e POPs</p>
      <ProcessList rows={filtered} view={view} />
    </>
  );
}
