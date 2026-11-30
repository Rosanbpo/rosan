-- AlterEnum
ALTER TYPE "ClientNoteKind" ADD VALUE 'RAPIDA';

-- AlterTable
ALTER TABLE "ClientReminder" ADD COLUMN     "requestId" TEXT;

-- AlterTable
ALTER TABLE "ClientRequest" ADD COLUMN     "amount" DECIMAL(12,2),
ADD COLUMN     "bank" TEXT,
ADD COLUMN     "occurredOn" DATE;

-- CreateTable
CREATE TABLE "StandardQuestion" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'TEXT',
    "parentId" TEXT,
    "docOnYes" BOOLEAN NOT NULL DEFAULT false,
    "docLabel" TEXT,
    "kinds" TEXT[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StandardQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientRequestQuestion" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'TEXT',
    "required" BOOLEAN NOT NULL DEFAULT true,
    "parentId" TEXT,
    "docOnYes" BOOLEAN NOT NULL DEFAULT false,
    "docLabel" TEXT,
    "standardId" TEXT,

    CONSTRAINT "ClientRequestQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientRequestAnswer" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "round" INTEGER NOT NULL DEFAULT 1,
    "body" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'RASCUNHO',
    "portalUserId" TEXT,
    "userName" TEXT,
    "returnId" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientRequestAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientReturn" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "portalUserId" TEXT,
    "userName" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientReturnItem" (
    "id" TEXT NOT NULL,
    "returnId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "ClientReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StandardQuestion_organizationId_category_idx" ON "StandardQuestion"("organizationId", "category");

-- CreateIndex
CREATE INDEX "ClientRequestQuestion_requestId_position_idx" ON "ClientRequestQuestion"("requestId", "position");

-- CreateIndex
CREATE INDEX "ClientRequestAnswer_requestId_idx" ON "ClientRequestAnswer"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientRequestAnswer_questionId_round_key" ON "ClientRequestAnswer"("questionId", "round");

-- CreateIndex
CREATE INDEX "ClientReturn_clientId_createdAt_idx" ON "ClientReturn"("clientId", "createdAt");

-- CreateIndex
CREATE INDEX "ClientReturn_organizationId_createdAt_idx" ON "ClientReturn"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "ClientReturnItem_returnId_idx" ON "ClientReturnItem"("returnId");

-- CreateIndex
CREATE INDEX "ClientReturnItem_requestId_idx" ON "ClientReturnItem"("requestId");

-- AddForeignKey
ALTER TABLE "StandardQuestion" ADD CONSTRAINT "StandardQuestion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StandardQuestion" ADD CONSTRAINT "StandardQuestion_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "StandardQuestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientRequestQuestion" ADD CONSTRAINT "ClientRequestQuestion_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ClientRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientRequestQuestion" ADD CONSTRAINT "ClientRequestQuestion_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ClientRequestQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientRequestAnswer" ADD CONSTRAINT "ClientRequestAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "ClientRequestQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientReturn" ADD CONSTRAINT "ClientReturn_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientReturnItem" ADD CONSTRAINT "ClientReturnItem_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "ClientReturn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

