"use client";

import type { LucideIcon } from "lucide-react";
import { LayoutGrid, MessageSquare, Music, Radio, Users, Lightbulb } from "lucide-react";

import { AnimatedTooltip } from "@/components/ui/smoothui/animated-tooltip";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardDef {
  key: string;
  label: string;
  icon: LucideIcon;
  hint: string;
}

const CARDS: StatCardDef[] = [
  { key: "songs", label: "Songs", icon: Music, hint: "Total tracks in the catalogue" },
  { key: "users", label: "Listeners", icon: Users, hint: "Registered app accounts" },
  { key: "categories", label: "Categories", icon: LayoutGrid, hint: "Browse sections in the app" },
  {
    key: "active",
    label: "Active now",
    icon: Radio,
    hint: "Users who made an API call in the last 5 minutes",
  },
  {
    key: "reports",
    label: "Reports",
    icon: MessageSquare,
    hint: "Song reports waiting in Community",
  },
  {
    key: "suggestions",
    label: "Suggestions",
    icon: Lightbulb,
    hint: "Listener song requests waiting in Community",
  },
];

export function StatCards({
  counts,
  activeUsers,
}: {
  counts: Record<string, number>;
  activeUsers: number;
}) {
  const value = (def: StatCardDef) => {
    if (def.key === "active") return activeUsers;
    return counts[def.key] ?? 0;
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 @xl/main:grid-cols-3 @5xl/main:grid-cols-6">
      {CARDS.map((def) => (
        <Card key={def.key} className="overflow-visible">
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <AnimatedTooltip content={def.hint} placement="top">
                <span className="cursor-help text-sm font-medium text-muted-foreground">
                  {def.label}
                </span>
              </AnimatedTooltip>
              <def.icon className="size-4 text-primary" aria-hidden />
            </div>
            <p className="text-3xl font-semibold tabular-nums tracking-tight">
              {value(def).toLocaleString()}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
