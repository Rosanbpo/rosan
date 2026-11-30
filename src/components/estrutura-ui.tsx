import Link from "next/link";
import type { ReactNode } from "react";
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
        <thead className="border-b border-hair bg-slate-50/60 text-left text-xs font-medium text-slate-500">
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

export function NewItemForm({ kinds, from, open }: { kinds: Kind[]; from: string; open?: boolean }) {
  return (
    <details id="novo" open={open} className="card mb-4 p-4">
      <summary className="cursor-pointer text-sm font-medium text-brand-900">Cadastrar item</summary>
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

export function SectionHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Flash({ ok, erro }: { ok?: string; erro?: string }) {
  if (!ok && !erro) return null;
  return ok
    ? <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{ok}</p>
    : <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>;
}

export function Progress({ pct, label, tone = "bg-brand-700" }: { pct: number; label?: string; tone?: string }) {
  const v = Math.max(0, Math.min(100, pct));
  return <div role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={cx("h-full rounded-full transition-all", tone)} style={{ width: `${v}%` }} /></div>;
}

export function StatCard({ label, value, href, hint }: { label: string; value: number | string; href?: string; hint?: string }) {
  const body = (<><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-brand-900">{value}</p>{hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}</>);
  const cls = "card block p-4";
  return href ? <Link href={href} className={cx(cls, "transition hover:border-brand-300")}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function Tabs({ items, current }: { items: Array<{ key: string; label: string; href: string; count?: number }>; current: string }) {
  return (
    <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-hair">
      {items.map((t) => (
        <Link key={t.key} role="tab" aria-selected={t.key === current} href={t.href} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition", t.key === current ? "border-brand-700 font-medium text-brand-900" : "border-transparent text-slate-500 hover:text-brand-900")}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 text-xs text-slate-400 tabular-nums">{t.count}</span>}
        </Link>
      ))}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="card p-8 text-center"><p className="text-sm font-medium text-brand-900">{title}</p>{children && <div className="mx-auto mt-1 max-w-md text-sm text-slate-500">{children}</div>}</div>;
}

export const fmtDate = (d: Date | null | undefined) => (d ? d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—");
