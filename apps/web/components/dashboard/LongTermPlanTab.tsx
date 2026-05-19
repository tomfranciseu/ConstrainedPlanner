"use client";

import { useCallback, useEffect, useState } from "react";

import type { SeasonPlanDto } from "@/lib/api/season-types";
import type { PlanDto } from "@/lib/planning/plan-dto";

import { CreateSeasonCard } from "./CreateSeasonCard";
import { DashboardAccordion } from "./DashboardAccordionSection";
import { GenerateSeasonWeeksCard } from "./GenerateSeasonWeeksCard";
import { SeasonOverviewCard } from "./SeasonOverviewCard";
import { SeasonPlansListCard } from "./SeasonPlansListCard";
import { SeasonRaceEditor } from "./SeasonRaceEditor";

type LongTermPlanTabProps = {
  athleteTimezone: string;
  seasons: SeasonPlanDto[];
  activeSeason: SeasonPlanDto | null;
  onSeasonsChange: (seasons: SeasonPlanDto[], active: SeasonPlanDto | null) => void;
  /** Updates the shared plan without leaving the long-term tab. */
  onPlanGenerated: (plan: PlanDto) => void;
  /** Opens the plan in the short-term tab for full schedule view. */
  onPlanSelect: (plan: PlanDto) => void;
};

export function LongTermPlanTab({
  athleteTimezone,
  seasons,
  activeSeason,
  onSeasonsChange,
  onPlanGenerated,
  onPlanSelect,
}: LongTermPlanTabProps) {
  const [selectedSeason, setSelectedSeason] = useState<SeasonPlanDto | null>(
    activeSeason ?? seasons[0] ?? null,
  );
  const [plansRefreshToken, setPlansRefreshToken] = useState(0);

  useEffect(() => {
    if (activeSeason) {
      setSelectedSeason((current) => current ?? activeSeason);
    }
  }, [activeSeason]);

  const handleSeasonCreated = useCallback(
    (season: SeasonPlanDto) => {
      const nextSeasons = [season, ...seasons.filter((item) => item.id !== season.id)];
      setSelectedSeason(season);
      onSeasonsChange(nextSeasons, season);
    },
    [onSeasonsChange, seasons],
  );

  const handleSeasonUpdated = useCallback(
    (season: SeasonPlanDto) => {
      const nextSeasons = seasons.map((item) => (item.id === season.id ? season : item));
      setSelectedSeason(season);
      onSeasonsChange(nextSeasons, season.status === "ACTIVE" ? season : activeSeason);
    },
    [activeSeason, onSeasonsChange, seasons],
  );

  const handleWeeksGenerated = useCallback(
    (plans: PlanDto[]) => {
      setPlansRefreshToken((token) => token + 1);
      const latest = plans[plans.length - 1];
      if (latest) {
        onPlanGenerated(latest);
      }
    },
    [onPlanGenerated],
  );

  const season = selectedSeason ?? activeSeason;

  return (
    <DashboardAccordion
      defaultExpandedKeys={[
        "season-overview",
        "season-create",
        "season-races",
        "season-generate",
        "season-plans",
      ]}
    >
      <SeasonOverviewCard season={season} />
      <CreateSeasonCard
        athleteTimezone={athleteTimezone}
        onSeasonCreated={handleSeasonCreated}
      />
      <SeasonRaceEditor season={season} onSeasonUpdated={handleSeasonUpdated} />
      <GenerateSeasonWeeksCard
        season={season}
        onWeeksGenerated={handleWeeksGenerated}
      />
      <SeasonPlansListCard
        season={season}
        seasons={seasons}
        onSeasonSelect={setSelectedSeason}
        onPlanSelect={onPlanSelect}
        refreshToken={plansRefreshToken}
      />
    </DashboardAccordion>
  );
}
