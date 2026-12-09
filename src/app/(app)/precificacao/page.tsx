import { Prisma } from "@prisma/client";
import { toColumns, type Answers } from "@/domain/diagnosis-form";
import { PageHeader } from "@/components/ui/layout";
import { PricingTabs } from "@/components/pricing-tabs";
import { PricingWizard } from "@/components/pricing-wizard";
import { requirePermission } from "@/server/context";
import { prisma } from "@/server/db";
import { clientScope } from "@/server/services/access";
import { toDiagnosis } from "@/server/services/diagnosis";
import { getPricingConfig } from "@/server/services/pricing-settings";

export const metadata = { title: "Precificação" };

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ empresa?: string; lead?: string }> }) {
  const { empresa, lead } = await searchParams;
  const actor = await requirePermission("pricing.manage");
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { capacityHours: true } });
  const config = await getPricingConfig(actor);
  const monthStart = new Date(`${new Date().toISOString().slice(0, 7)}-01T00:00:00-03:00`);
  const used = await prisma.timeEntry.aggregate({ where: { organizationId: actor.organizationId, workedOn: { gte: monthStart } }, _sum: { minutes: true } });
  const usedHours = Math.round(((used._sum.minutes ?? 0) / 60) * 10) / 10;
  const rows = await prisma.client.findMany({ where: { ...clientScope(actor), archivedAt: null }, orderBy: { tradeName: "asc" }, select: { id: true, tradeName: true, diagnosis: true } });
  const leadRows = await prisma.lead.findMany({ where: { organizationId: actor.organizationId, stage: { notIn: ["GANHO", "PERDIDO"] }, mappingAnswers: { not: Prisma.DbNull } }, orderBy: { companyName: "asc" }, select: { id: true, companyName: true, mappingAnswers: true } });
  // Uma linha com dados fora do padrão não pode derrubar a página inteira.
  const safe = <T,>(label: string, id: string, fn: () => T): T | null => {
    try {
      return fn();
    } catch (e) {
      console.error(`[precificacao] ${label} ${id}:`, e);
      return null;
    }
  };
  const leads = leadRows.flatMap((l) => {
    const answers = l.mappingAnswers;
    if (!answers || typeof answers !== "object" || Array.isArray(answers)) return [];
    const diagnosis = safe("lead", l.id, () => toDiagnosis(toColumns(answers as Answers)));
    return diagnosis ? [{ id: `lead:${l.id}`, name: `${l.companyName} (lead)`, diagnosis }] : [];
  });
  const clients = rows.map((c) => ({ id: c.id, name: c.tradeName, diagnosis: c.diagnosis ? safe("cliente", c.id, () => toDiagnosis(c.diagnosis!)) : null }));
  return (
    <>
      <PageHeader title="Precificação consultiva" description="Do mapeamento ao contrato: descubra quanto cobrar de um novo cliente sem perder margem." />
      <PricingTabs active="consultiva" />
      <PricingWizard
        config={config}
        capacityHours={org.capacityHours}
        usedHours={usedHours}
        clients={[...clients, ...leads]}
        initialClientId={lead ? `lead:${lead}` : undefined}
        initialCompany={empresa}
      />
    </>
  );
}
