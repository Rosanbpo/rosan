-- Inventário da Estrutura da Rosan (tabelas novas; não altera nenhuma tabela existente).
CREATE TABLE "StructureInventoryItem" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "area" TEXT,
    "sourceModule" TEXT,
    "sourceType" TEXT,
    "sourceId" TEXT,
    "sourceHref" TEXT,
    "implStatus" TEXT NOT NULL DEFAULT 'PENDENTE',
    "validation" TEXT NOT NULL DEFAULT 'AGUARDANDO_VALIDACAO',
    "autoPendencies" TEXT,
    "pendencies" TEXT,
    "suggestions" TEXT,
    "notes" TEXT,
    "needsCentralize" BOOLEAN NOT NULL DEFAULT false,
    "decision" TEXT,
    "manual" BOOLEAN NOT NULL DEFAULT false,
    "duplicateOfId" TEXT,
    "surveyedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StructureInventoryItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StructureInventoryItem_organizationId_sourceType_sourceId_key" ON "StructureInventoryItem"("organizationId", "sourceType", "sourceId");
CREATE INDEX "StructureInventoryItem_organizationId_kind_idx" ON "StructureInventoryItem"("organizationId", "kind");
CREATE INDEX "StructureInventoryItem_organizationId_validation_idx" ON "StructureInventoryItem"("organizationId", "validation");

CREATE TABLE "StructureInventoryLink" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    CONSTRAINT "StructureInventoryLink_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StructureInventoryLink_fromId_toId_key" ON "StructureInventoryLink"("fromId", "toId");
CREATE INDEX "StructureInventoryLink_organizationId_idx" ON "StructureInventoryLink"("organizationId");
