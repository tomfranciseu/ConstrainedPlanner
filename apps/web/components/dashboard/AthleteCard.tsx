import { Chip } from "@heroui/react";

import type { AthleteDto } from "@/lib/api/types";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

type AthleteCardProps = {
  athlete: AthleteDto | null;
};

export function AthleteCard({ athlete }: AthleteCardProps) {
  return (
    <DashboardAccordionSection
      id="athlete"
      title="Athlete"
      description="Active MVP profile"
    >
      {athlete ? (
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-semibold">{athlete.name}</p>
          <div className="flex flex-wrap gap-2">
            <Chip size="sm" variant="secondary">
              {athlete.timezone}
            </Chip>
            <Chip size="sm" variant="tertiary">
              {athlete.id}
            </Chip>
          </div>
        </div>
      ) : (
        <p className="text-default-500 text-sm">
          No athlete found. Run the database seed to create the MVP athlete.
        </p>
      )}
    </DashboardAccordionSection>
  );
}
