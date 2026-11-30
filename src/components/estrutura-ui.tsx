import Link from "next/link";
import { cx } from "@/lib/ui";
import { IMPL_STATUS, KINDS, VALIDATION, type ImplStatus, type Kind, type Validation } from "@/domain/inventory";
import { createItemAction } from "@/app/actions/estrutura";

const IMPL_TONE: Record<ImplStatus, string> = {
  IMPLEMENTADO: "bg-emerald-100 text-emerald-800", PARCIAL: "bg-amber-100 text-amber-900", VISUAL: "bg-sky-100 text-sky-800",
  PENDENTE: "bg-slate-100 text-slate-700", PRECISA_REVISAO: "bg-orange-100 text-orange-900", DUPLICADO: "bg-rose-100 text-rose-800",
};
const VAL_TONE: Record<Validation, string> = {
  AGUARDANDO_VALIDACAO: "bg-slate-100 text-slate-700", APROVADO: "bg-emerald-100 text-emerald-800", NECESSITA_AJUSTES: "bg-amber-100 text-amber-900", REPROVADO: "bg-rose-100 text-rose-800",
};

export const ImplBadge = ({ v }: { v: string }) => <span className={cx("rounded-full px-2 py-0.5 text-xs font-medium", IMPL_TONE[v as ImplStatus] ?? "bg-slate-100")}>{IMPL_STATUS[v as ImplStatus] ?? v}</span>;
export const ValBadge = ({ v }: { v: string }) => <span className={cx("rounded-full px-2 py-0.5 text-xs font-medium", VAL_TONE[v as Validation] ?? "bg-slate-100")}>{VALIDATION[v as Validation] ?? v}</span>;

export interface Row { id: string; kind: string; name: string; description: string | null; area: string | null; sourceModule: string | null; implStatus: string; validation: string; manual: boolean }

export function InventoryTable({ rows, from }: { rows: Row[]; from: string }) {
  if (rows.length === 0) return <p className="card p-5 text-sm text-slate-600">Nada encontrado com estes filtros. Use “Atualizar levantamento” na Visão geral para ler a Central, ou cadastre um item.</p>;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-hair text-left text-xs text-slate-500">
          <tr><th className="p-3">Item</th><th className="p-3">Tipo</th><th className="p-3">Área</th><th className="p-3">Origem</th><th className="p-3">Implementação</th><th className="p-3">Validação</th></tr>
        </thead>
        <tbody className="divide-y divide-hair">
          {rows.map((r) => (
            <tr key={r.id} className="align-top hover:bg-slate-50/60">
              <td className="p-3"><Link href={`/estrutura/item/${r.id}`} className="font-medium text-brand-800 hover:underline">{r.name}</Link>{r.description && <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-slate-500">{r.description}</p>}</td>
              <td className="p-3 text-slate-600">{KINDS[r.kind as Kind] ?? r.kind}</td>
              <td className="p-3 text-slate-600">{r.area ?? "—"}</td>
              <td className="p-3 text-slate-600">{r.manual ? "Cadastro manual" : r.sourceModule}</td>
              <td className="p-3"><ImplBadge v={r.implStatus} /></td>
              <td className="p-3"><ValBadge v={r.validation} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <input type="hidden" value={from} readOnly />
    </div>
  );
}

export function FilterBar({ action, sp, kinds }: { action: string; sp: Record<string, string | undefined>; kinds?: Kind[] }) {
  return (
    <form action={action} className="card mb-4 flex flex-wrap items-end gap-2 p-3">
      <label className="text-xs text-slate-500">Buscar<input name="q" defaultValue={sp.q ?? ""} placeholder="Nome, descrição ou módulo" className="input mt-1 w-56 text-sm" /></label>
      {kinds && kinds.length > 1 && (
        <label className="text-xs text-slate-500">Tipo<select name="kind" defaultValue={sp.kind ?? ""} className="input mt-1 text-sm"><option value="">Todos</option>{kinds.map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}</select></label>
      )}
      <label className="text-xs text-slate-500">Implementação<select name="impl" defaultValue={sp.impl ?? ""} className="input mt-1 text-sm"><option value="">Todas</option>{Object.entries(IMPL_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="text-xs text-slate-500">Validação<select name="validation" defaultValue={sp.validation ?? ""} className="input mt-1 text-sm"><option value="">Todas</option>{Object.entries(VALIDATION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="text-xs text-slate-500">Área<input name="area" defaultValue={sp.area ?? ""} placeholder="Ex.: Comercial" className="input mt-1 w-36 text-sm" /></label>
      <button type="submit" className="btn-secondary">Filtrar</button>
    </form>
  );
}

export function NewItemForm({ kinds, from }: { kinds: Kind[]; from: string }) {
  return (
    <details className="card mb-4 p-4">
      <summary className="cursor-pointer text-sm font-medium text-brand-900">➕ Cadastrar item</summary>
      <form action={createItemAction} className="mt-3 grid gap-3 md:grid-cols-2">
        <input type="hidden" name="voltar" value={from} />
        <label className="text-sm">Tipo<select name="kind" className="input mt-1" defaultValue={kinds[0]}>{kinds.map((k) => <option key={k} value={k}>{KINDS[k]}</option>)}</select></label>
        <label className="text-sm">Nome<input name="name" required minLength={3} className="input mt-1" /></label>
        <label className="text-sm md:col-span-2">Descrição<textarea name="description" rows={3} className="input mt-1" /></label>
        <label className="text-sm">Categoria<input name="category" className="input mt-1" /></label>
        <label className="text-sm">Área responsável<input name="area" className="input mt-1" /></label>
        <label className="text-sm">Link para o conteúdo (Drive, Canva, tela da Central…)<input name="sourceHref" placeholder="https:// ou /tela" className="input mt-1" /></label>
        <label className="text-sm">Situação<select name="implStatus" className="input mt-1" defaultValue="PENDENTE">{Object.entries(IMPL_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-sm md:col-span-2">Sugestão de melhoria<textarea name="suggestions" rows={2} className="input mt-1" /></label>
        <div><button type="submit" className="btn-primary">Cadastrar</button></div>
      </form>
    </details>
  );
}
