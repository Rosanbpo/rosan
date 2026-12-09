-- Garante as colunas do mapeamento do lead em bancos que aplicaram a primeira versão da migração 20261231190400
-- (que criava colunas "diagnostic*"). Em bancos novos as colunas já existem e nada muda.
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "mappingToken" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "mappingTokenAt" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "mappingSubmittedAt" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "mappingAnswers" JSONB;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "mappingDraft" JSONB;
CREATE UNIQUE INDEX IF NOT EXISTS "Lead_mappingToken_key" ON "Lead"("mappingToken");
