import {
  ExternalSource,
  IntervalsAuthMode,
  Intensity,
  PlanStatus,
  PrismaClient,
  RacePriority,
  SeasonPhaseKind,
  SeasonPlanStatus,
  SeasonPlanType,
  Sport,
  SupplementKind,
  SyncStatus,
  ValidationSeverity,
  Weekday,
} from "@prisma/client";

import {
  SEED_ATHLETE_ID,
  SEED_CONSTRAINTS_ID,
  SEED_INTERVALS_ID,
  SEED_PLAN_ID,
  SEED_PLAN_REQUEST_ID,
  SEED_SEASON_ID,
  SEED_SEASON_PHASE_BASE_ID,
} from "../lib/db/seed-ids";

const prisma = new PrismaClient();

function dateOnly(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function dateTime(isoDate: string, time = "08:00:00"): Date {
  return new Date(`${isoDate}T${time}.000Z`);
}

async function main(): Promise<void> {
  const athlete = await prisma.athlete.upsert({
    where: { id: SEED_ATHLETE_ID },
    create: {
      id: SEED_ATHLETE_ID,
      name: "Tom",
      timezone: "Europe/Brussels",
    },
    update: {
      name: "Tom",
      timezone: "Europe/Brussels",
    },
  });

  await prisma.athleteConstraints.upsert({
    where: { athleteId: athlete.id },
    create: {
      id: SEED_CONSTRAINTS_ID,
      athleteId: athlete.id,
      targetWeeklyMinutes: 480,
      minWeeklyMinutes: 360,
      maxWeeklyMinutes: 600,
      enforceMinimumVolume: false,
      defaultMaxMinutesPerDay: 120,
      maxHardSessions: 2,
      maxRunSessions: 4,
      maxBikeSessions: 4,
      maxSwimSessions: 3,
      availableDays: [
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "SATURDAY",
        "SUNDAY",
      ],
      swimDays: ["TUESDAY"],
      preferredLongBikeDay: Weekday.SATURDAY,
      preferredLongRunDay: Weekday.SUNDAY,
      unavailableDates: ["2026-05-20"],
      restDates: ["2026-05-20"],
      forbiddenCandidateIds: [],
      objectiveWeights: {
        volumeCloseness: 8,
        sportDistribution: 14,
        preferredLongWorkoutDays: 8,
        loadSmoothing: 3,
        fatigueAvoidance: 6,
        variety: 4,
      },
    },
    update: {
      targetWeeklyMinutes: 480,
      minWeeklyMinutes: 360,
      maxWeeklyMinutes: 600,
    },
  });

  await prisma.intervalsConnection.upsert({
    where: { athleteId: athlete.id },
    create: {
      id: SEED_INTERVALS_ID,
      athleteId: athlete.id,
      externalAthleteId: "i123456",
      authMode: IntervalsAuthMode.BEARER_TOKEN,
      accessTokenRef: "env:INTERVALS_ACCESS_TOKEN",
      lastSyncAt: dateTime("2026-05-17", "10:00:00"),
      lastSyncStatus: SyncStatus.SUCCESS,
      lastSyncMessage: "Seed data — credentials loaded from environment at runtime.",
    },
    update: {
      externalAthleteId: "i123456",
      lastSyncStatus: SyncStatus.SUCCESS,
    },
  });

  const sampleActivities = [
    {
      externalId: "icu-act-001",
      sport: Sport.RUN,
      startTime: dateTime("2026-05-16", "07:15:00"),
      localDate: dateOnly("2026-05-16"),
      durationMinutes: 45,
      distanceMeters: 9200,
      trainingLoad: 52,
      intensity: Intensity.EASY,
    },
    {
      externalId: "icu-act-002",
      sport: Sport.BIKE,
      startTime: dateTime("2026-05-15", "18:30:00"),
      localDate: dateOnly("2026-05-15"),
      durationMinutes: 75,
      distanceMeters: 38500,
      trainingLoad: 88,
      intensity: Intensity.MODERATE,
    },
    {
      externalId: "icu-act-003",
      sport: Sport.SWIM,
      startTime: dateTime("2026-05-14", "06:45:00"),
      localDate: dateOnly("2026-05-14"),
      durationMinutes: 40,
      distanceMeters: 1800,
      trainingLoad: 45,
      intensity: Intensity.EASY,
    },
  ] as const;

  for (const activity of sampleActivities) {
    await prisma.trainingActivity.upsert({
      where: {
        athleteId_externalSource_externalId: {
          athleteId: athlete.id,
          externalSource: ExternalSource.INTERVALS_ICU,
          externalId: activity.externalId,
        },
      },
      create: {
        athleteId: athlete.id,
        externalSource: ExternalSource.INTERVALS_ICU,
        ...activity,
        rawPayload: {
          source: "seed",
          note: "Synthetic normalized activity — not a live Intervals.icu payload.",
        },
      },
      update: {
        durationMinutes: activity.durationMinutes,
        trainingLoad: activity.trainingLoad,
      },
    });
  }

  await prisma.dailyWellness.upsert({
    where: {
      athleteId_date: {
        athleteId: athlete.id,
        date: dateOnly("2026-05-18"),
      },
    },
    create: {
      athleteId: athlete.id,
      date: dateOnly("2026-05-18"),
      sleepHours: 7.5,
      fatigueScore: 3,
      sorenessScore: 2,
      motivationScore: 4,
      hrv: null,
    },
    update: {
      sleepHours: 7.5,
      fatigueScore: 3,
      sorenessScore: 2,
    },
  });

  await prisma.trainingPlan.upsert({
    where: { id: SEED_PLAN_ID },
    create: {
      id: SEED_PLAN_ID,
      athleteId: athlete.id,
      requestId: SEED_PLAN_REQUEST_ID,
      contractVersion: "1.1",
      status: PlanStatus.OPTIMAL,
      startDate: dateOnly("2026-05-19"),
      endDate: dateOnly("2026-05-25"),
      objectiveScore: 247,
      solverStatus: "OPTIMAL",
      solverMeta: {
        rawStatus: "OPTIMAL",
        solveTimeMs: 42,
        objectiveValue: 247,
        selectedCandidateIds: ["RUN_EASY_45"],
      },
      explanationFacts: [
        {
          code: "PREFERRED_LONG_BIKE_DAY_USED",
          severity: "INFO",
          message: "Long bike placed on preferred day.",
          date: "2026-05-23",
          candidateId: "BIKE_LONG_120",
          values: { preferredDay: "SATURDAY" },
        },
      ],
      workouts: {
        create: [
          {
            date: dateOnly("2026-05-19"),
            candidateId: "RUN_EASY_45",
            sport: Sport.RUN,
            title: "Easy Run",
            durationMinutes: 45,
            intensity: Intensity.EASY,
            purpose: "Aerobic maintenance",
            isKeyWorkout: false,
            isLongWorkout: false,
            tags: ["aerobic"],
          },
          {
            date: dateOnly("2026-05-20"),
            candidateId: "REST",
            sport: Sport.REST,
            title: "Rest Day",
            durationMinutes: 0,
            intensity: Intensity.REST,
            purpose: "Recovery",
            isKeyWorkout: false,
            isLongWorkout: false,
          },
        ],
      },
      validationResults: {
        create: [
          {
            severity: ValidationSeverity.INFO,
            code: "VOLUME_CLOSENESS",
            message: "Weekly volume within target band.",
            details: { penalty: 20, contribution: 200 },
          },
        ],
      },
    },
    update: {
      status: PlanStatus.OPTIMAL,
      objectiveScore: 247,
    },
  });

  const season = await prisma.seasonPlan.upsert({
    where: { id: SEED_SEASON_ID },
    create: {
      id: SEED_SEASON_ID,
      athleteId: athlete.id,
      name: "2026 Tri Season (seed)",
      planType: SeasonPlanType.TRIATHLON,
      status: SeasonPlanStatus.ACTIVE,
      seasonStartDate: dateOnly("2026-05-19"),
      seasonEndDate: dateOnly("2026-09-07"),
      phases: {
        create: [
          {
            id: SEED_SEASON_PHASE_BASE_ID,
            orderIndex: 0,
            name: "Base",
            phaseKind: SeasonPhaseKind.BASE,
            startDate: dateOnly("2026-05-19"),
            endDate: dateOnly("2026-09-07"),
            volumeMultiplier: 0.9,
            constraintOverrides: {
              maxHardSessions: 1,
              forbiddenCandidateIds: ["RUN_HARD_60", "BIKE_HARD_75"],
            },
          },
        ],
      },
      races: {
        create: [
          {
            name: "Main Triathlon",
            date: dateOnly("2026-08-15"),
            priority: RacePriority.A,
            sportFocus: SeasonPlanType.TRIATHLON,
          },
        ],
      },
      supplements: {
        create: [
          {
            supplementKind: SupplementKind.CORE,
            weekdays: ["MONDAY", "WEDNESDAY"],
            minSessionsPerWeek: 1,
            maxSessionsPerWeek: 2,
          },
          {
            supplementKind: SupplementKind.MOBILITY,
            weekdays: ["FRIDAY"],
            minSessionsPerWeek: 1,
            maxSessionsPerWeek: 1,
          },
        ],
      },
    },
    update: {
      name: "2026 Tri Season (seed)",
      status: SeasonPlanStatus.ACTIVE,
    },
  });

  console.log(`Seeded athlete ${athlete.name} (${athlete.id}), season ${season.id}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
