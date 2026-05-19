import "server-only";

import { SyncStatus } from "@prisma/client";

import { getDefaultAthlete } from "@/lib/db/athlete";
import { prisma } from "@/lib/prisma";

import {
  getConfiguredExternalAthleteId,
  resolveIntervalsAuthHeaders,
} from "./resolve-auth";
import { listRecentActivities } from "./client";
import { subtractDaysIsoDate } from "./endpoints";
import { IntervalsError, IntervalsMappingError } from "./errors";
import {
  mapIcuActivityToTrainingActivityInput,
  type TrainingActivityUpsertInput,
} from "./mapper";

export interface SyncRecentIntervalsActivitiesParams {
  athleteId: string;
  daysBack?: number;
}

export interface SyncRecentIntervalsActivitiesResult {
  imported: number;
  updated: number;
  skipped: number;
  lastSyncAt: string;
}

const DEFAULT_DAYS_BACK = 90;

function toUpsertData(input: TrainingActivityUpsertInput) {
  const { athleteId, ...data } = input;
  return { athleteId, data };
}

export async function syncRecentIntervalsActivities(
  params: SyncRecentIntervalsActivitiesParams,
): Promise<SyncRecentIntervalsActivitiesResult> {
  const daysBack = params.daysBack ?? DEFAULT_DAYS_BACK;
  const athlete = await prisma.athlete.findUnique({
    where: { id: params.athleteId },
    include: { intervalsConnection: true },
  });

  if (!athlete) {
    throw new IntervalsError("CONFIGURATION_ERROR", "Athlete not found.");
  }

  const connection = athlete.intervalsConnection;
  const externalAthleteId = getConfiguredExternalAthleteId(connection);
  const since = subtractDaysIsoDate(new Date(), daysBack);
  const auth = await resolveIntervalsAuthHeaders(connection);

  let activities;
  try {
    activities = await listRecentActivities(
      {
        athleteId: externalAthleteId,
        since,
      },
      { auth },
    );
  } catch (error) {
    await prisma.intervalsConnection.updateMany({
      where: { athleteId: params.athleteId },
      data: {
        lastSyncStatus: SyncStatus.FAILED,
        lastSyncMessage:
          error instanceof IntervalsError
            ? error.message
            : "Intervals.icu sync failed.",
      },
    });
    throw error;
  }

  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const lastSyncAt = new Date();

  await prisma.$transaction(async (tx) => {
    for (const icuActivity of activities) {
      try {
        const input = mapIcuActivityToTrainingActivityInput(
          icuActivity,
          params.athleteId,
        );
        const { athleteId, data } = toUpsertData(input);

        const existing = await tx.trainingActivity.findUnique({
          where: {
            athleteId_externalSource_externalId: {
              athleteId,
              externalSource: data.externalSource,
              externalId: data.externalId,
            },
          },
          select: { id: true },
        });

        await tx.trainingActivity.upsert({
          where: {
            athleteId_externalSource_externalId: {
              athleteId,
              externalSource: data.externalSource,
              externalId: data.externalId,
            },
          },
          create: {
            athleteId,
            ...data,
          },
          update: data,
        });

        if (existing) {
          updated += 1;
        } else {
          imported += 1;
        }
      } catch (error) {
        if (error instanceof IntervalsMappingError) {
          skipped += 1;
          continue;
        }
        throw error;
      }
    }

    await tx.intervalsConnection.updateMany({
      where: { athleteId: params.athleteId },
      data: {
        lastSyncAt,
        lastSyncStatus: SyncStatus.SUCCESS,
        lastSyncMessage: `Imported ${imported}, updated ${updated}, skipped ${skipped}.`,
      },
    });
  });

  return {
    imported,
    updated,
    skipped,
    lastSyncAt: lastSyncAt.toISOString(),
  };
}

/** MVP helper: sync for the default seeded athlete. */
export async function syncDefaultAthleteIntervalsActivities(
  daysBack?: number,
): Promise<SyncRecentIntervalsActivitiesResult> {
  const athlete = await getDefaultAthlete();
  if (!athlete) {
    throw new IntervalsError(
      "CONFIGURATION_ERROR",
      "No active athlete found. Run the database seed.",
    );
  }

  return syncRecentIntervalsActivities({
    athleteId: athlete.id,
    daysBack,
  });
}
