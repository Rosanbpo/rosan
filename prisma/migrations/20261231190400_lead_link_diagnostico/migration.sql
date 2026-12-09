-- Mapeamento (questionário de diagnóstico do cliente) também para leads: link, respostas e rascunho.
ALTER TABLE "Lead" ADD COLUMN "mappingToken" TEXT;
ALTER TABLE "Lead" ADD COLUMN "mappingTokenAt" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN "mappingSubmittedAt" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN "mappingAnswers" JSONB;
ALTER TABLE "Lead" ADD COLUMN "mappingDraft" JSONB;
CREATE UNIQUE INDEX "Lead_mappingToken_key" ON "Lead"("mappingToken");
