import { PricingTabs } from "@/components/pricing-tabs";
import { PageHeader, Card } from "@/components/ui/layout";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { TIME_FIELDS, DEFAULT_TIMES, chargedHourRate } from "@/domain/consultive-pricing";
import { resetPricingTimesAction, savePricingConfigAction } from "@/app/actions/pricing";
import { requirePermission } from "@/server/context";
import { getPricingConfig } from "@/server/services/pricing-settings";

export const metadata = { title: "Custos e tempos · Precificação" };

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default async function PricingConfigPage() {
  const actor = await requirePermission("pricing.manage");
  const c = await getPricingConfig(actor);
  const field = (label: string, name: string, value: number | null, hint?: string, unit?: string) => (
    <label className="block text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      <div className="mt-1 flex items-center gap-2">
        <input name={name} inputMode="decimal" defaultValue={value ?? ""} className="input max-w-44" />
        {unit && <span className="text-xs text-slate-500">{unit}</span>}
      </div>
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
  return (
    <>
      <PageHeader title="Custos e tempos da precificação" description="Configure uma vez e a Precificação consultiva usa estes valores em todas as propostas." />
      <PricingTabs active="config" />
      {!c.saved && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Você ainda não salvou nada aqui. Os tempos abaixo são estimativas iniciais da Rosan: ajuste para o seu ritmo real e salve.</p>}
      <ActionForm action={savePricingConfigAction} className="space-y-5">
        <Card title="💰 Seus custos e metas" description="Base de todo o cálculo de preço.">
          <div className="grid gap-5 md:grid-cols-3">
            {field("Salário mínimo (R$)", "minimumWage", c.minimumWage, `Hora cobrada = salário mínimo ÷ 220 × 10 = ${brl(chargedHourRate(c.minimumWage))}. O piso é meio salário mínimo.`)}
            {field("Seu custo por hora (R$)", "hourCost", c.hourCost, "Quanto CUSTA 1 hora de trabalho (salário e encargos). Não é o que você cobra. Se deixar vazio, uso metade da hora cobrada.")}
            {field("Custos fixos da operação (%)", "overheadPct", c.overheadPct, "Quanto soma de custos fixos (sistemas, contador, internet…) sobre o custo das horas de cada cliente.", "%")}
            {field("Meta de margem (%)", "marginTarget", c.marginTarget, "A precificação avisa se o preço ficar abaixo dessa margem de contribuição.", "%")}
            {field("Custo do sistema por cliente (R$/mês)", "systemCost", c.systemCost, "Quanto o sistema custa para atender 1 cliente. Na precificação de cada cliente você escolhe se soma esse valor ou não.")}
            {field("Imposto sobre o seu faturamento (%)", "taxPct", c.taxPct, "Ex.: Simples Nacional Anexo III ≈ 6%, Anexo V ≈ 8,8%, Lucro Presumido ≈ 13,5%, MEI 0%.", "%")}
          </div>
        </Card>
        <Card title="⏱️ Tempo por serviço" description="Quanto tempo cada serviço leva por mês. O sistema multiplica pelo volume do cliente e soma as horas.">
          <div className="grid gap-5 md:grid-cols-3">
            {TIME_FIELDS.map((f) => field(f.label, `t_${f.key}`, c.times[f.key], `Padrão: ${DEFAULT_TIMES[f.key]}`, f.unit))}
          </div>
        </Card>
        <SubmitButton pendingText="Salvando…">Salvar custos e tempos</SubmitButton>
      </ActionForm>
      <ActionForm action={resetPricingTimesAction} className="mt-3" confirm="Voltar todos os tempos para o padrão?">
        <button type="submit" className="btn-secondary btn-sm">Voltar os tempos ao padrão</button>
      </ActionForm>
    </>
  );
}
