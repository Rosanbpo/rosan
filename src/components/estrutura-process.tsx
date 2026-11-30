import Link from "next/link";
import { ImplBadge, ValBadge } from "@/components/estrutura-ui";
import type { ProcessRow } from "@/server/services/inventory";

const stepsLabel = (n: number) => (n === 0 ? "Sem etapas estruturadas" : `${n} ${n === 1 ? "etapa" : "etapas"}`);

export function ProcessList({ rows, view }: { rows: ProcessRow[]; view: "list" | "cards" }) {
  if (rows.length === 0) return <p className="card p-6 text-center text-sm text-slate-500">Nenhum processo encontrado com estes filtros.</p>;
  if (view === "cards") {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((r) => (
          <Link key={r.id} href={`/estrutura/processos/${r.id}`} className="card flex flex-col gap-2 p-4 transition hover:border-brand-300">
            <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold text-brand-900">{r.name}</p><span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{r.kind === "POP" ? "POP" : "Processo"}</span></div>
            <p className="line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">{r.description ?? "Sem descrição cadastrada."}</p>
            <p className="text-xs text-slate-500">{r.area ?? "Sem área"} · {stepsLabel(r.steps)}</p>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-1"><ImplBadge v={r.implStatus} /><ValBadge v={r.validation} /></div>
          </Link>
        ))}
      </div>
    );
  }
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b border-hair bg-slate-50/60 text-left text-xs font-medium text-slate-500">
          <tr><th className="p-3">Processo</th><th className="p-3">Área</th><th className="p-3">Etapas</th><th className="p-3">Situação</th><th className="p-3">Validação</th></tr>
        </thead>
        <tbody className="divide-y divide-hair">
          {rows.map((r) => (
            <tr key={r.id} className="align-top hover:bg-slate-50/60">
              <td className="p-3"><Link href={`/estrutura/processos/${r.id}`} className="font-medium text-brand-800 hover:underline">{r.name}</Link><p className="mt-0.5 line-clamp-1 max-w-md text-xs text-slate-500">{r.description ?? (r.kind === "POP" ? "POP" : "Processo")}</p></td>
              <td className="p-3 text-slate-600">{r.area ?? "—"}</td>
              <td className="p-3 tabular-nums text-slate-600">{r.steps || "—"}</td>
              <td className="p-3"><ImplBadge v={r.implStatus} /></td>
              <td className="p-3"><ValBadge v={r.validation} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
