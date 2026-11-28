-- CreateEnum
CREATE TYPE "PfStageStatus" AS ENUM ('NAO_INICIADA', 'EM_ANDAMENTO', 'CONCLUIDA', 'PENDENTE');

-- CreateEnum
CREATE TYPE "PfMeetingKind" AS ENUM ('REUNIAO_1', 'REUNIAO_2', 'REUNIAO_3', 'MENSAL', 'EXTRAORDINARIA');

-- CreateEnum
CREATE TYPE "PfMeetingStatus" AS ENUM ('PREVISTA', 'REALIZADA', 'REMARCADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "PfActionStatus" AS ENUM ('PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELADA');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PfContinuity" ADD VALUE 'ENCERROU';
ALTER TYPE "PfContinuity" ADD VALUE 'INTERESSE';
ALTER TYPE "PfContinuity" ADD VALUE 'NAO_DESEJA';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PfStatus" ADD VALUE 'EXECUCAO_EM_ANDAMENTO';
ALTER TYPE "PfStatus" ADD VALUE 'TERCEIRA_REUNIAO_AGENDADA';
ALTER TYPE "PfStatus" ADD VALUE 'ENCERRADA';



-- CreateTable
CREATE TABLE "PfStage" (
    "id" TEXT NOT NULL,
    "journeyId" TEXT NOT NULL,
    "stage" INTEGER NOT NULL,
    "status" "PfStageStatus" NOT NULL DEFAULT 'NAO_INICIADA',
    "startedAt" DATE,
    "completedAt" DATE,
    "pending" TEXT,
    "notes" TEXT,
    "responsible" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PfStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PfMeeting" (
    "id" TEXT NOT NULL,
    "journeyId" TEXT NOT NULL,
    "kind" "PfMeetingKind" NOT NULL,
    "status" "PfMeetingStatus" NOT NULL DEFAULT 'PREVISTA',
    "plannedOn" DATE,
    "plannedTime" TEXT,
    "doneOn" DATE,
    "link" TEXT,
    "agenda" TEXT,
    "notes" TEXT,
    "decisions" TEXT,
    "guidance" TEXT,
    "nextSteps" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PfMeeting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PfProfile" (
    "id" TEXT NOT NULL,
    "journeyId" TEXT NOT NULL,
    "profession" TEXT,
    "city" TEXT,
    "relevantInfo" TEXT,
    "incomeSources" TEXT,
    "goals" TEXT,
    "difficulties" TEXT,
    "internalNotes" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PfProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PfAction" (
    "id" TEXT NOT NULL,
    "journeyId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "responsible" TEXT,
    "dueOn" DATE,
    "status" "PfActionStatus" NOT NULL DEFAULT 'PENDENTE',
    "notes" TEXT,
    "doneOn" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PfAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PfStage_journeyId_stage_key" ON "PfStage"("journeyId", "stage");

-- CreateIndex
CREATE INDEX "PfMeeting_journeyId_kind_idx" ON "PfMeeting"("journeyId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "PfProfile_journeyId_key" ON "PfProfile"("journeyId");

-- CreateIndex
CREATE INDEX "PfAction_journeyId_status_idx" ON "PfAction"("journeyId", "status");

-- AddForeignKey
ALTER TABLE "PfStage" ADD CONSTRAINT "PfStage_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "PfJourney"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PfMeeting" ADD CONSTRAINT "PfMeeting_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "PfJourney"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PfProfile" ADD CONSTRAINT "PfProfile_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "PfJourney"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PfAction" ADD CONSTRAINT "PfAction_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "PfJourney"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reuniões 1 e 2 que já estavam registradas passam para a nova tabela de reuniões.
INSERT INTO "PfMeeting" ("id", "journeyId", "kind", "status", "plannedOn", "updatedAt")
SELECT 'mig1_' || "id", "id", 'REUNIAO_1', 'PREVISTA', "meeting1At", now() FROM "PfJourney" WHERE "meeting1At" IS NOT NULL;
INSERT INTO "PfMeeting" ("id", "journeyId", "kind", "status", "plannedOn", "updatedAt")
SELECT 'mig2_' || "id", "id", 'REUNIAO_2', 'PREVISTA', "meeting2At", now() FROM "PfJourney" WHERE "meeting2At" IS NOT NULL;

-- Itens do checklist: de 10 etapas para 9, mantendo o que já foi marcado.
UPDATE "PfJourney" j SET "doneItems" = COALESCE((
  SELECT array_agg(DISTINCT m."new")
  FROM unnest(j."doneItems") AS k("old")
  JOIN (VALUES
    ('2.0','1.0'),('2.1','1.1'),('2.2','1.2'),('2.3','1.3'),
    ('3.0','1.4'),('3.1','2.0'),('3.2','2.1'),('3.3','2.2'),('3.4','2.3'),
    ('4.0','4.0'),('4.1','4.1'),('4.2','4.2'),
    ('5.0','3.0'),('5.1','3.1'),
    ('6.0','5.0'),('6.1','5.1'),('6.2','5.2'),('6.3','5.3'),('6.4','5.4'),('6.5','5.5'),
    ('7.0','5.6'),('7.1','5.7'),
    ('8.0','8.0'),('8.1','8.1'),('8.2','9.0'),('8.3','8.2'),
    ('9.0','9.1')
  ) AS m("old","new") ON m."old" = k."old"
), ARRAY[]::text[]);

-- AlterTable
ALTER TABLE "PfJourney" DROP COLUMN "meeting1At",
DROP COLUMN "meeting2At";
