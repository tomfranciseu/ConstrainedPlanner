-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Sport" AS ENUM ('SWIM', 'BIKE', 'RUN', 'STRENGTH', 'REST', 'OTHER');

-- CreateEnum
CREATE TYPE "Intensity" AS ENUM ('REST', 'EASY', 'MODERATE', 'HARD', 'RACE_SPECIFIC');

-- CreateEnum
CREATE TYPE "Weekday" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('OPTIMAL', 'FEASIBLE', 'INFEASIBLE', 'ERROR');

-- CreateEnum
CREATE TYPE "ValidationSeverity" AS ENUM ('INFO', 'WARNING', 'ERROR');

-- CreateEnum
CREATE TYPE "ExternalSource" AS ENUM ('INTERVALS_ICU');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('SUCCESS', 'FAILED', 'PARTIAL');

-- CreateEnum
CREATE TYPE "IntervalsAuthMode" AS ENUM ('API_KEY', 'BEARER_TOKEN', 'OAUTH');

-- CreateTable
CREATE TABLE "Athlete" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Brussels',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Athlete_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AthleteConstraints" (
    "id" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "targetWeeklyMinutes" INTEGER NOT NULL,
    "minWeeklyMinutes" INTEGER,
    "maxWeeklyMinutes" INTEGER NOT NULL,
    "enforceMinimumVolume" BOOLEAN NOT NULL DEFAULT false,
    "defaultMaxMinutesPerDay" INTEGER,
    "maxHardSessions" INTEGER NOT NULL,
    "maxRunSessions" INTEGER,
    "maxBikeSessions" INTEGER,
    "maxSwimSessions" INTEGER,
    "availableDays" JSONB NOT NULL,
    "swimDays" JSONB NOT NULL,
    "preferredLongBikeDay" "Weekday",
    "preferredLongRunDay" "Weekday",
    "unavailableDates" JSONB NOT NULL,
    "restDates" JSONB NOT NULL,
    "forbiddenCandidateIds" JSONB NOT NULL,
    "objectiveWeights" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AthleteConstraints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntervalsConnection" (
    "id" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "externalAthleteId" TEXT NOT NULL,
    "authMode" "IntervalsAuthMode" NOT NULL,
    "accessTokenRef" TEXT,
    "lastSyncAt" TIMESTAMP(3),
    "lastSyncStatus" "SyncStatus",
    "lastSyncMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntervalsConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingActivity" (
    "id" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "externalSource" "ExternalSource" NOT NULL,
    "externalId" TEXT NOT NULL,
    "sport" "Sport" NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "localDate" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "distanceMeters" DOUBLE PRECISION,
    "trainingLoad" DOUBLE PRECISION,
    "intensity" "Intensity",
    "avgHeartRate" INTEGER,
    "avgPower" INTEGER,
    "normalizedPower" INTEGER,
    "avgPaceSecondsPerKm" INTEGER,
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyWellness" (
    "id" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "sleepHours" DOUBLE PRECISION,
    "restingHeartRate" INTEGER,
    "hrv" DOUBLE PRECISION,
    "fatigueScore" INTEGER,
    "sorenessScore" INTEGER,
    "motivationScore" INTEGER,
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyWellness_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingPlan" (
    "id" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "contractVersion" TEXT NOT NULL,
    "status" "PlanStatus" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "objectiveScore" INTEGER,
    "solverStatus" TEXT,
    "solverMeta" JSONB,
    "explanationFacts" JSONB NOT NULL,
    "planningRequestSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlannedWorkout" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "candidateId" TEXT NOT NULL,
    "sport" "Sport" NOT NULL,
    "title" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "intensity" "Intensity" NOT NULL,
    "purpose" TEXT NOT NULL,
    "isKeyWorkout" BOOLEAN NOT NULL DEFAULT false,
    "isLongWorkout" BOOLEAN NOT NULL DEFAULT false,
    "tags" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlannedWorkout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanValidationResult" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "severity" "ValidationSeverity" NOT NULL,
    "code" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "date" TIMESTAMP(3),
    "candidateId" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanValidationResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanGenerationLog" (
    "id" TEXT NOT NULL,
    "athleteId" TEXT NOT NULL,
    "planId" TEXT,
    "requestId" TEXT NOT NULL,
    "planningRequest" JSONB NOT NULL,
    "planningResponse" JSONB,
    "durationMs" INTEGER,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanGenerationLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AthleteConstraints_athleteId_key" ON "AthleteConstraints"("athleteId");

-- CreateIndex
CREATE UNIQUE INDEX "IntervalsConnection_athleteId_key" ON "IntervalsConnection"("athleteId");

-- CreateIndex
CREATE INDEX "TrainingActivity_athleteId_startTime_idx" ON "TrainingActivity"("athleteId", "startTime");

-- CreateIndex
CREATE INDEX "TrainingActivity_athleteId_sport_idx" ON "TrainingActivity"("athleteId", "sport");

-- CreateIndex
CREATE INDEX "TrainingActivity_athleteId_localDate_idx" ON "TrainingActivity"("athleteId", "localDate");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingActivity_athleteId_externalSource_externalId_key" ON "TrainingActivity"("athleteId", "externalSource", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "DailyWellness_athleteId_date_key" ON "DailyWellness"("athleteId", "date");

-- CreateIndex
CREATE INDEX "TrainingPlan_athleteId_createdAt_idx" ON "TrainingPlan"("athleteId", "createdAt");

-- CreateIndex
CREATE INDEX "TrainingPlan_athleteId_startDate_idx" ON "TrainingPlan"("athleteId", "startDate");

-- CreateIndex
CREATE INDEX "PlannedWorkout_planId_idx" ON "PlannedWorkout"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "PlannedWorkout_planId_date_key" ON "PlannedWorkout"("planId", "date");

-- CreateIndex
CREATE INDEX "PlanValidationResult_planId_idx" ON "PlanValidationResult"("planId");

-- CreateIndex
CREATE INDEX "PlanValidationResult_severity_idx" ON "PlanValidationResult"("severity");

-- CreateIndex
CREATE INDEX "PlanGenerationLog_athleteId_createdAt_idx" ON "PlanGenerationLog"("athleteId", "createdAt");

-- CreateIndex
CREATE INDEX "PlanGenerationLog_requestId_idx" ON "PlanGenerationLog"("requestId");

-- AddForeignKey
ALTER TABLE "AthleteConstraints" ADD CONSTRAINT "AthleteConstraints_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntervalsConnection" ADD CONSTRAINT "IntervalsConnection_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingActivity" ADD CONSTRAINT "TrainingActivity_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyWellness" ADD CONSTRAINT "DailyWellness_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingPlan" ADD CONSTRAINT "TrainingPlan_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedWorkout" ADD CONSTRAINT "PlannedWorkout_planId_fkey" FOREIGN KEY ("planId") REFERENCES "TrainingPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanValidationResult" ADD CONSTRAINT "PlanValidationResult_planId_fkey" FOREIGN KEY ("planId") REFERENCES "TrainingPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanGenerationLog" ADD CONSTRAINT "PlanGenerationLog_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanGenerationLog" ADD CONSTRAINT "PlanGenerationLog_planId_fkey" FOREIGN KEY ("planId") REFERENCES "TrainingPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
