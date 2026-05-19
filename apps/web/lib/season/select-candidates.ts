import type { SeasonPlanType } from "@/lib/contracts/season-plan";
import type { WorkoutCandidate } from "@/lib/contracts/planning";
import { MVP_CANDIDATE_LIBRARY } from "@/lib/planning/candidate-library";

const RUNNING_FORBIDDEN_PREFIXES = ["BIKE_", "SWIM_"] as const;
const CYCLING_FORBIDDEN_PREFIXES = ["RUN_", "SWIM_"] as const;

export function selectCandidatesForPlanType(
  planType: SeasonPlanType,
  extraForbiddenIds: string[] = [],
): WorkoutCandidate[] {
  const forbidden = new Set(extraForbiddenIds);

  if (planType === "RUNNING") {
    for (const candidate of MVP_CANDIDATE_LIBRARY) {
      if (
        RUNNING_FORBIDDEN_PREFIXES.some((prefix) => candidate.id.startsWith(prefix)) ||
        candidate.sport === "BIKE" ||
        candidate.sport === "SWIM"
      ) {
        forbidden.add(candidate.id);
      }
    }
  }

  if (planType === "CYCLING") {
    for (const candidate of MVP_CANDIDATE_LIBRARY) {
      if (
        CYCLING_FORBIDDEN_PREFIXES.some((prefix) => candidate.id.startsWith(prefix)) ||
        candidate.sport === "RUN" ||
        candidate.sport === "SWIM"
      ) {
        forbidden.add(candidate.id);
      }
    }
  }

  return MVP_CANDIDATE_LIBRARY.filter((candidate) => !forbidden.has(candidate.id));
}

export function sportCapsForPlanType(
  planType: SeasonPlanType,
  caps: { maxRunSessions: number; maxBikeSessions: number; maxSwimSessions: number },
): { maxRunSessions: number; maxBikeSessions: number; maxSwimSessions: number } {
  switch (planType) {
    case "RUNNING":
      return { ...caps, maxBikeSessions: 0, maxSwimSessions: 0 };
    case "CYCLING":
      return { ...caps, maxRunSessions: 0, maxSwimSessions: 0 };
    default:
      return caps;
  }
}
