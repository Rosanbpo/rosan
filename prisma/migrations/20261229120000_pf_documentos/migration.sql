-- CreateTable
CREATE TABLE "PfDocument" (
    "id" TEXT NOT NULL,
    "journeyId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'EM_ELABORACAO',
    "data" JSONB NOT NULL DEFAULT '{}',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "completedById" TEXT,

    CONSTRAINT "PfDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PfDocumentRevision" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "summary" TEXT,
    "changes" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "PfDocumentRevision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PfDocument_journeyId_kind_idx" ON "PfDocument"("journeyId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "PfDocument_journeyId_kind_version_key" ON "PfDocument"("journeyId", "kind", "version");

-- CreateIndex
CREATE INDEX "PfDocumentRevision_documentId_createdAt_idx" ON "PfDocumentRevision"("documentId", "createdAt");

-- AddForeignKey
ALTER TABLE "PfDocument" ADD CONSTRAINT "PfDocument_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "PfJourney"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PfDocumentRevision" ADD CONSTRAINT "PfDocumentRevision_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "PfDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

