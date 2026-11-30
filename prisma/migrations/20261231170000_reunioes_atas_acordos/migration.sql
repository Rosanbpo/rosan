-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "agreementId" TEXT,
ADD COLUMN     "clientDeclaredAt" TIMESTAMP(3),
ADD COLUMN     "clientDeclaredBy" TEXT,
ADD COLUMN     "forClient" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "linkKey" TEXT,
ADD COLUMN     "minuteId" TEXT,
ADD COLUMN     "portalPublishedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ClientMeeting" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT,
    "format" TEXT NOT NULL DEFAULT 'ONLINE',
    "link" TEXT,
    "location" TEXT,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'AGENDADA',
    "meetingType" TEXT NOT NULL DEFAULT 'OUTRA',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientMeeting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientMeetingEvent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "authorName" TEXT,
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientMeetingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientMinute" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "meetingId" TEXT,
    "title" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startTime" TEXT,
    "meetingType" TEXT NOT NULL DEFAULT 'OUTRA',
    "participants" TEXT,
    "internalNotes" TEXT NOT NULL DEFAULT '',
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientMinute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientMinuteEvent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "minuteId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "authorName" TEXT,
    "summary" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientMinuteEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClientAgreement" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "minuteId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "context" TEXT,
    "agreedOn" DATE NOT NULL,
    "shareMarked" BOOLEAN NOT NULL DEFAULT false,
    "sharedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClientAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClientMeeting_clientId_date_idx" ON "ClientMeeting"("clientId", "date");

-- CreateIndex
CREATE INDEX "ClientMeeting_organizationId_date_idx" ON "ClientMeeting"("organizationId", "date");

-- CreateIndex
CREATE INDEX "ClientMeetingEvent_meetingId_createdAt_idx" ON "ClientMeetingEvent"("meetingId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClientMinute_meetingId_key" ON "ClientMinute"("meetingId");

-- CreateIndex
CREATE INDEX "ClientMinute_clientId_date_idx" ON "ClientMinute"("clientId", "date");

-- CreateIndex
CREATE INDEX "ClientMinuteEvent_minuteId_createdAt_idx" ON "ClientMinuteEvent"("minuteId", "createdAt");

-- CreateIndex
CREATE INDEX "ClientAgreement_minuteId_position_idx" ON "ClientAgreement"("minuteId", "position");

-- CreateIndex
CREATE INDEX "ClientAgreement_clientId_idx" ON "ClientAgreement"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "Task_linkKey_key" ON "Task"("linkKey");

-- AddForeignKey
ALTER TABLE "ClientMeeting" ADD CONSTRAINT "ClientMeeting_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMeetingEvent" ADD CONSTRAINT "ClientMeetingEvent_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "ClientMeeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMinute" ADD CONSTRAINT "ClientMinute_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMinute" ADD CONSTRAINT "ClientMinute_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "ClientMeeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientMinuteEvent" ADD CONSTRAINT "ClientMinuteEvent_minuteId_fkey" FOREIGN KEY ("minuteId") REFERENCES "ClientMinute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientAgreement" ADD CONSTRAINT "ClientAgreement_minuteId_fkey" FOREIGN KEY ("minuteId") REFERENCES "ClientMinute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

