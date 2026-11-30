-- CreateTable
CREATE TABLE "ClientJourneyStage" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PROXIMA',
    "completedAt" TIMESTAMP(3),
    "ownerName" TEXT,
    "clientAction" TEXT,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientJourneyStage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClientJourneyStage_clientId_position_idx" ON "ClientJourneyStage"("clientId", "position");

-- AddForeignKey
ALTER TABLE "ClientJourneyStage" ADD CONSTRAINT "ClientJourneyStage_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

