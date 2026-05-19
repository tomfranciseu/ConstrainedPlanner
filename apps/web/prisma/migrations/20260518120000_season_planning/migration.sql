-- CreateEnum
CREATE TYPE "SeasonPlanType" AS ENUM ('TRIATHLON', 'RUNNING', 'CYCLING');

-- CreateEnum
CREATE TYPE "SeasonPlanStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SeasonPhaseKind" AS ENUM ('BASE', 'BUILD', 'PEAK', 'TAPER', 'RECOVERY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "RacePriority" AS ENUM ('A', 'B', 'C');

-- CreateEnum
CREATE TYPE "SupplementKind" AS ENUM ('CORE', 'MOBILITY', 'STRENGTH');

-- CreateTable
CREATE TABLE "SeasonPlan" (
    "id" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "planType" "SeasonPlanType" NOT NULL,
    "status" "SeasonPlanStatus" NOT NULL DEFAULT 'DRAFT',
    "seasonStartDate" TIMESTAMP(3) NOT NULL,
    "seasonEndDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeasonPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeasonPhase" (
    "id" TEXT NOT NULL,
    "seasonPlanId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "phaseKind" "SeasonPhaseKind" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "volumeMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "constraintOverrides" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeasonPhase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeasonRace" (
    "id" TEXT NOT NULL,
    "seasonPlanId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "priority" "RacePriority" NOT NULL,
    "sportFocus" "SeasonPlanType",
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeasonRace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplementSchedule" (
    "id" TEXT NOT NULL,
    "seasonPlanId" TEXT NOT NULL,
    "phaseId" TEXT,
    "supplementKind" "SupplementKind" NOT NULL,
    "weekdays" JSONB NOT NULL,
    "minSessionsPerWeek" INTEGER NOT NULL,
    "maxSessionsPerWeek" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplementSchedule_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "TrainingPlan" ADD COLUMN "seasonPlanId" TEXT,
ADD COLUMN "seasonPhaseId" TEXT,
ADD COLUMN "weekStartDate" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "SeasonPlan_athleteId_status_idx" ON "SeasonPlan"("athleteId", "status");

-- CreateIndex
CREATE INDEX "SeasonPlan_athleteId_seasonStartDate_idx" ON "SeasonPlan"("athleteId", "seasonStartDate");

-- CreateIndex
CREATE UNIQUE INDEX "SeasonPhase_seasonPlanId_orderIndex_key" ON "SeasonPhase"("seasonPlanId", "orderIndex");

-- CreateIndex
CREATE INDEX "SeasonPhase_seasonPlanId_startDate_idx" ON "SeasonPhase"("seasonPlanId", "startDate");

-- CreateIndex
CREATE INDEX "SeasonRace_seasonPlanId_date_idx" ON "SeasonRace"("seasonPlanId", "date");

-- CreateIndex
CREATE INDEX "SupplementSchedule_seasonPlanId_idx" ON "SupplementSchedule"("seasonPlanId");

-- CreateIndex
CREATE INDEX "SupplementSchedule_phaseId_idx" ON "SupplementSchedule"("phaseId");

-- CreateIndex
CREATE INDEX "TrainingPlan_seasonPlanId_weekStartDate_idx" ON "TrainingPlan"("seasonPlanId", "weekStartDate");

-- AddForeignKey
ALTER TABLE "SeasonPlan" ADD CONSTRAINT "SeasonPlan_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeasonPhase" ADD CONSTRAINT "SeasonPhase_seasonPlanId_fkey" FOREIGN KEY ("seasonPlanId") REFERENCES "SeasonPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeasonRace" ADD CONSTRAINT "SeasonRace_seasonPlanId_fkey" FOREIGN KEY ("seasonPlanId") REFERENCES "SeasonPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplementSchedule" ADD CONSTRAINT "SupplementSchedule_seasonPlanId_fkey" FOREIGN KEY ("seasonPlanId") REFERENCES "SeasonPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplementSchedule" ADD CONSTRAINT "SupplementSchedule_phaseId_fkey" FOREIGN KEY ("phaseId") REFERENCES "SeasonPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingPlan" ADD CONSTRAINT "TrainingPlan_seasonPlanId_fkey" FOREIGN KEY ("seasonPlanId") REFERENCES "SeasonPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingPlan" ADD CONSTRAINT "TrainingPlan_seasonPhaseId_fkey" FOREIGN KEY ("seasonPhaseId") REFERENCES "SeasonPhase"("id") ON DELETE SET NULL ON UPDATE CASCADE;
