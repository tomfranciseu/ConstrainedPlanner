"use client";

import type { ReactNode } from "react";
import { Accordion } from "@heroui/react";

type DashboardAccordionProps = {
  children: ReactNode;
  defaultExpandedKeys?: Iterable<string>;
};

export function DashboardAccordion({
  children,
  defaultExpandedKeys = ["intervals", "generate"],
}: DashboardAccordionProps) {
  return (
    <Accordion
      variant="surface"
      className="w-full"
      allowsMultipleExpanded
      defaultExpandedKeys={defaultExpandedKeys}
    >
      {children}
    </Accordion>
  );
}

type DashboardAccordionSectionProps = {
  id: string;
  title: string;
  description?: string;
  titleExtra?: ReactNode;
  children: ReactNode;
};

export function DashboardAccordionSection({
  id,
  title,
  description,
  titleExtra,
  children,
}: DashboardAccordionSectionProps) {
  return (
    <Accordion.Item id={id}>
      <Accordion.Heading>
        <Accordion.Trigger className="w-full gap-3">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left">
            <span className="text-base font-semibold">{title}</span>
            {description ? (
              <span className="text-default-500 text-xs font-normal">{description}</span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {titleExtra}
            <Accordion.Indicator />
          </div>
        </Accordion.Trigger>
      </Accordion.Heading>
      <Accordion.Panel>
        <Accordion.Body className="flex flex-col gap-4 pt-1">{children}</Accordion.Body>
      </Accordion.Panel>
    </Accordion.Item>
  );
}
