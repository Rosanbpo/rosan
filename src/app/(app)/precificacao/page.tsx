import { Prisma } from "@prisma/client";
import { toColumns, type Answers } from "@/domain/diagnosis-form";
import { PageHeader } from "@/components/ui/layout";
import { PricingTabs } from "@/components/pricing-tabs";
import { PricingWizard } from "@/components/pricing-wizard";
import { requirePermission } from "@/server/context";
import { prisma } from "@/server/db";
import { clientScope } from "@/server/services/access";
import { toDiagnosis } from "@/server/services/diagnosis";
import { DEFAULT_MINIMUM_WAGE } from "@/domain/consultive-pricing";

export const metadata = { title: "Precificação" };

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ empresa?: string; lead?: string }> }) {
  const { empresa, lead } = await searchParams;
  const actor = await requirePermission("pricing.manage");
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { hourCost: true, capacityHours: true } });
  const monthStart = new Date(`${new Date().toISOString().slice(0, 7)}-01T00:00:00-03:00`);
  const used = await prisma.timeEntry.aggregate({ where: { organizationId: actor.organizationId, workedOn: { gte: monthStart } }, _sum: { minutes: true } });
  const usedHours = Math.round(((used._sum.minutes ?? 0) / 60) * 10) / 10;
  const rows = await prisma.client.findMany({ where: { ...clientScope(actor), archivedAt: null }, orderBy: { tradeName: "asc" }, select: { id: true, tradeName: true, diagnosis: true } });
  const leadRows = await prisma.lead.findMany({ where: { organizationId: actor.organizationId, stage: { notIn: ["GANHO", "PERDIDO"] }, mappingAnswers: { not: Prisma.DbNull } }, orderBy: { companyName: "asc" }, select: { id: true, companyName: true, mappingAnswers: true } });
  const leads = leadRows.map((l) => ({ id: `lead:${l.id}`, name: `${l.companyName} (lead)`, diagnosis: toDiagnosis(toColumns(l.mappingAnswers as Answers)) }));
  const clients = rows.map((c) => ({ id: c.id, name: c.tradeName, diagnosis: c.diagnosis ? toDiagnosis(c.diagnosis) : null }));
  return (
    <>
      <PageHeader title="Precificação consultiva" description="Do diagnóstico ao contrato: descubra quanto cobrar de um novo cliente sem perder margem." />
      <PricingTabs active="consultiva" />
      <PricingWizard
        hourCost={org.hourCost === null ? null : Number(org.hourCost)}
        capacityHours={org.capacityHours}
        usedHours={usedHours}
        defaultWage={DEFAULT_MINIMUM_WAGE}
        clients={[...clients, ...leads]}
        initialClientId={lead ? `lead:${lead}` : undefined}
        initialCompany={empresa}
      />
    </>
  );
}
