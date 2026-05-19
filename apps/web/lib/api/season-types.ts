import type { SeasonPlanBlueprint } from "@/lib/contracts/season-plan";

export type SeasonPlanDto = SeasonPlanBlueprint;

export type CreateSeasonPlanDto = {
  name: string;
  planType: SeasonPlanBlueprint["planType"];
  seasonStartDate: string;
  seasonEndDate: string;
  templateId?: "triathlon-16w" | "running-12w" | "cycling-12w";
  status?: SeasonPlanBlueprint["status"];
};

export type UpdateSeasonPlanDto = {
  name?: string;
  planType?: SeasonPlanBlueprint["planType"];
  seasonStartDate?: string;
  seasonEndDate?: string;
  status?: SeasonPlanBlueprint["status"];
};

export type SeasonRaceDto = SeasonPlanBlueprint["races"][number];

export type ReplaceSeasonRacesDto = {
  races: Array<{
    id?: string;
    name: string;
    date: string;
    priority: "A" | "B" | "C";
    sportFocus?: SeasonPlanBlueprint["planType"];
    notes?: string;
  }>;
};

export type GenerateSeasonWeeksDto = {
  horizonStartDate?: string;
  weeks?: number;
};
