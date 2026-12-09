-- Link do diagnóstico também para leads (antes só existia para clientes).
ALTER TABLE "Lead" ADD COLUMN "diagnosticToken" TEXT;
ALTER TABLE "Lead" ADD COLUMN "diagnosticTokenAt" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN "diagnosticSubmittedAt" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN "diagnosticDraft" JSONB;
CREATE UNIQUE INDEX "Lead_diagnosticToken_key" ON "Lead"("diagnosticToken");
