-- Custos e tempos da precificação + serviços extras do mapeamento.
ALTER TABLE "ClientDiagnosis" ADD COLUMN "pricingExtra" JSONB;
CREATE TABLE "PricingSettings" (
  "organizationId" TEXT NOT NULL,
  "minimumWage" DECIMAL(10,2) NOT NULL DEFAULT 1621,
  "hourCost" DECIMAL(10,2),
  "overheadPct" DECIMAL(6,2) NOT NULL DEFAULT 15,
  "marginTarget" DECIMAL(5,2) NOT NULL DEFAULT 35,
  "taxPct" DECIMAL(5,2) NOT NULL DEFAULT 6,
  "times" JSONB NOT NULL DEFAULT '{}',
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PricingSettings_pkey" PRIMARY KEY ("organizationId")
);
