import Link from "next/link";
import { monthLabel } from "@/components/closing-panel";
import { EmptyState, PageHeader } from "@/components/ui/layout";
import { isCompetenceMonth, shiftMonth } from "@/domain/closing";
import { requireActor } from "@/server/context";
import { closingBoard, currentCompetence, type ClosingStage } from "@/server/services/closings";
import { str } from "@/server/page-utils";

export const metadata = { title: "Fechamento do mês" };

const COLUMNS: { stage: ClosingStage; label: string; hint: string; tint: string }[] = [
  { stage: "A_FAZER", label: "A fazer", hint: "Nenhum item do checklist feito", tint: "border-slate-200 bg-slate-50/60" },
  { stage: "EM_ANDAMENTO", label: "Em andamento", hint: "Checklist começou", tint: "border-amber-200 bg-amber-50/40" },
  { stage: "CONCLUIDO", label: "Pronto para enviar", hint: "Checklist concluído", tint: "border-sky-200 bg-sky-50/40" },
  { stage: "ENVIADO", label: "Enviado", hint: "Fechamento publicado ao cliente", tint: "border-emerald-200 bg-emerald-50/40" },
];

export default async function FechamentoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireActor();
  const sp = await searchParams;
  const requested = str(sp, "mes");
  const month = isCompetenceMonth(requested) ? requested : currentCompetence();
  const rows = await closingBoard(actor, month);
  const href = (m: string) => `/fechamento?mes=${m}`;

  return (
    <>
      <PageHeader
        title="Fechamento do mês"
        description="Cada cliente ativo no seu passo do fechamento. Abra o cliente para marcar o checklist e enviar."
        actions={
          <div className="flex items-center gap-2">
            <Link className="btn-secondary" href={href(shiftMonth(month, -1))} aria-label="Mês anterior">←</Link>
            <span className="min-w-40 text-center text-sm font-medium">{monthLabel(month)}</span>
            <Link className="btn-secondary" href={href(shiftMonth(month, 1))} aria-label="Próximo mês">→</Link>
          </div>
        }
      />
      {rows.length === 0 ? (
        <EmptyState title="Nenhum cliente ativo" description="Os clientes ativos e em implantação aparecem aqui." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-4">
          {COLUMNS.map((col) => {
            const list = rows.filter((r) => r.stage === col.stage);
            return (
              <section key={col.stage} aria-label={col.label} className={`rounded-xl border p-3 ${col.tint}`}>
                <h2 className="flex items-baseline justify-between text-sm font-semibold text-brand-900">
                  {col.label}
                  <span className="font-lora text-lg tabular-nums">{list.length}</span>
                </h2>
                <p className="mb-3 text-xs text-slate-500">{col.hint}</p>
                <ul className="space-y-2">
                  {list.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={col.stage === "CONCLUIDO" ? `/clientes/${r.id}?aba=portal` : `/clientes/${r.id}?aba=fechamentos&mes=${month}`}
                        className="block rounded-lg bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-slate-200 transition-colors hover:ring-brand-500"
                      >
                        <span className="block truncate font-medium text-slate-800">{r.name}</span>
                        <span className="text-xs text-slate-500">
                          {col.stage === "CONCLUIDO" ? "Enviar ao cliente" : r.total ? `${r.done} de ${r.total} itens` : "Checklist não iniciado"}
                        </span>
                      </Link>
                    </li>
                  ))}
                  {list.length === 0 && <li className="px-1 py-2 text-xs text-slate-400">Nenhum cliente</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
