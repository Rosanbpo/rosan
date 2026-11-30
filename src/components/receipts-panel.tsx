import { registerReceiptAction, removeReceiptAction, setInvoiceLinkAction } from "@/app/actions/receipts";
import { monthLabel } from "@/components/closing-panel";
import { Card } from "@/components/ui/layout";
import type { ReceiptMonth, ReceiptStatus } from "@/server/services/receipts";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const day = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const STATUS: Record<ReceiptStatus | "ATRASADO", { label: string; cls: string }> = {
  RECEBIDO: { label: "Recebido", cls: "bg-pastel-sage text-emerald-800" },
  PARCIAL: { label: "Recebido em parte", cls: "bg-pastel-yel text-amber-800" },
  ABERTO: { label: "A receber", cls: "bg-pastel-sky text-brand-900" },
  ATRASADO: { label: "Em atraso", cls: "bg-pastel-rose text-red-800" },
  SEM_VALOR: { label: "Sem mensalidade definida", cls: "bg-slate-100 text-slate-600" },
};

export function ReceiptsPanel({ clientId, months, monthlyFee, billingDay, billingDay2, today }: { clientId: string; months: ReceiptMonth[]; monthlyFee: number | null; billingDay: number | null; billingDay2: number | null; today: string }) {
  const totalReceived = months.reduce((a, m) => a + m.received, 0);
  const late = months.filter((m) => m.overdue);
  const lateAmount = late.reduce((a, m) => a + Math.max(0, (m.expected ?? 0) - m.received), 0);
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Dê baixa quando o cliente pagar a Rosan. {monthlyFee ? `Mensalidade contratada: ${brl(monthlyFee)}` : "Defina a mensalidade em Dados do cliente para acompanhar o que falta receber."}
        {billingDay ? ` Vencimento dia ${billingDay}${billingDay2 ? ` e ${billingDay2}` : ""}.` : ""} Recebido nos últimos {months.length} meses: <strong>{brl(totalReceived)}</strong>.
      </p>
      {late.length > 0 && (
        <div className="rounded-3xl bg-pastel-rose px-4 py-3 text-sm text-red-900">
          <strong>{brl(lateAmount)}</strong> em atraso ({late.length} {late.length === 1 ? "mês" : "meses"}: {late.map((m) => monthLabel(m.competence).split(" de ")[0]).join(", ")}). Quando o cliente pagar, dê baixa no mês correspondente.
        </div>
      )}
      {months.map((m) => {
        const st = STATUS[m.overdue ? "ATRASADO" : m.status];
        const rest = m.expected ? Math.max(0, Math.round((m.expected - m.received) * 100) / 100) : 0;
        return (
          <Card key={m.competence} title={monthLabel(m.competence)}>
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className={`rounded-full px-3 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>
              {m.expected !== null && <span className="text-slate-600">Contratado {brl(m.expected)}</span>}
              <span className="text-slate-600">Recebido {brl(m.received)}</span>
              {rest > 0 && m.received > 0 && <span className="text-slate-600">Falta {brl(rest)}</span>}
            </div>
            {m.receipts.length > 0 && (
              <ul className="mb-3 divide-y divide-hair text-sm">
                {m.receipts.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-1.5">
                    <span>
                      {day(r.receivedOn)} · <strong>{brl(r.amount)}</strong>
                      {r.method ? ` · ${r.method}` : ""}
                      {r.note ? <span className="text-slate-500"> · {r.note}</span> : null}
                    </span>
                    <form action={removeReceiptAction.bind(null, r.id)}>
                      <button type="submit" className="text-xs text-slate-400 hover:text-red-600">desfazer</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <form action={setInvoiceLinkAction.bind(null, clientId, m.competence)} className="mb-3 flex flex-wrap items-end gap-2">
              <label className="min-w-60 flex-1 text-xs text-slate-600">Link da fatura (Conta Azul), que o cliente abre no portal
                <input name="url" type="url" maxLength={1000} defaultValue={m.invoiceUrl ?? ""} placeholder="https://…" className="input mt-0.5 w-full" />
              </label>
              <button type="submit" className="btn-secondary btn-sm">{m.invoiceUrl ? "Atualizar link" : "Salvar link"}</button>
              {m.invoiceUrl && <a href={m.invoiceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-700 underline">abrir</a>}
            </form>
            {m.status !== "RECEBIDO" || m.receipts.length === 0 ? (
              <form action={registerReceiptAction.bind(null, clientId, m.competence)} className="flex flex-wrap items-end gap-2">
                <label className="text-xs text-slate-600">Valor recebido
                  <input name="amount" required inputMode="decimal" defaultValue={rest > 0 ? String(rest).replace(".", ",") : m.expected ? String(m.expected).replace(".", ",") : ""} placeholder="0,00" className="input mt-0.5 w-32" />
                </label>
                <label className="text-xs text-slate-600">Data
                  <input name="receivedOn" type="date" required max={today} defaultValue={today} className="input mt-0.5" />
                </label>
                <label className="text-xs text-slate-600">Forma
                  <input name="method" maxLength={60} placeholder="Pix, boleto…" className="input mt-0.5 w-32" />
                </label>
                <label className="min-w-40 flex-1 text-xs text-slate-600">Observação
                  <input name="note" maxLength={300} className="input mt-0.5 w-full" />
                </label>
                <button type="submit" className="btn-primary">Dar baixa</button>
              </form>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}
