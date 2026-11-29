-- CreateTable
CREATE TABLE "PfIntakeForm" (
    "id" TEXT NOT NULL,
    "journeyId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "firstSavedAt" TIMESTAMP(3),
    "lastSavedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "answers" JSONB NOT NULL DEFAULT '{}',
    "createdById" TEXT,

    CONSTRAINT "PfIntakeForm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PfIntakeEdit" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "note" TEXT,
    "byUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PfIntakeEdit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PfIntakeForm_token_key" ON "PfIntakeForm"("token");

-- CreateIndex
CREATE INDEX "PfIntakeForm_journeyId_idx" ON "PfIntakeForm"("journeyId");

-- CreateIndex
CREATE INDEX "PfIntakeEdit_formId_questionId_idx" ON "PfIntakeEdit"("formId", "questionId");

-- AddForeignKey
ALTER TABLE "PfIntakeForm" ADD CONSTRAINT "PfIntakeForm_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "PfJourney"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PfIntakeEdit" ADD CONSTRAINT "PfIntakeEdit_formId_fkey" FOREIGN KEY ("formId") REFERENCES "PfIntakeForm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

