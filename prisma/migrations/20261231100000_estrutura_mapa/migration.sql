-- Link por item do mapa da estrutura e itens acrescentados pela administradora.
ALTER TABLE "StructureReview" ADD COLUMN "url" TEXT;

CREATE TABLE "StructureCustomItem" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StructureCustomItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StructureCustomItem_organizationId_area_idx" ON "StructureCustomItem"("organizationId", "area");
