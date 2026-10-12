import type { TEventColor } from "@/connect/calendar/core/types";

export const COLORS: TEventColor[] = [
  "blue",
  "green",
  "red",
  "yellow",
  "purple",
  "orange",
];

export interface IEventStage {
  color: TEventColor;
  label: string;
  shortLabel: string;
  description: string;
  dotClass: string;
  bgLightClass: string;
  textColorClass: string;
  borderClass: string;
  badgeClass: string;
}

export const EVENT_STAGES: Record<TEventColor, IEventStage> = {
  red: {
    color: "red",
    label: "High Priority",
    shortLabel: "High",
    description: "Urgent deadlines, VIP fairs & critical admissions",
    dotClass: "bg-red-500",
    bgLightClass: "bg-red-50 dark:bg-red-950/40",
    textColorClass: "text-red-700 dark:text-red-300",
    borderClass: "border-red-200 dark:border-red-800",
    badgeClass:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300",
  },
  orange: {
    color: "orange",
    label: "Follow-Up Needed",
    shortLabel: "Follow-Up",
    description: "Lead follow-up, post-event tasks & student contact",
    dotClass: "bg-orange-500",
    bgLightClass: "bg-orange-50 dark:bg-orange-950/40",
    textColorClass: "text-orange-700 dark:text-orange-300",
    borderClass: "border-orange-200 dark:border-orange-800",
    badgeClass:
      "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-300",
  },
  yellow: {
    color: "yellow",
    label: "Pending Review",
    shortLabel: "Pending",
    description: "Tentative dates, awaiting partner or venue approval",
    dotClass: "bg-amber-400",
    bgLightClass: "bg-amber-50 dark:bg-amber-950/40",
    textColorClass: "text-amber-800 dark:text-amber-300",
    borderClass: "border-amber-200 dark:border-amber-800",
    badgeClass:
      "border-yellow-200 bg-yellow-50 text-yellow-800 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
  },
  green: {
    color: "green",
    label: "Active / Confirmed",
    shortLabel: "Active",
    description: "Confirmed, live sessions or ongoing programs",
    dotClass: "bg-emerald-500",
    bgLightClass: "bg-emerald-50 dark:bg-emerald-950/40",
    textColorClass: "text-emerald-700 dark:text-emerald-300",
    borderClass: "border-emerald-200 dark:border-emerald-800",
    badgeClass:
      "border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-300",
  },
  blue: {
    color: "blue",
    label: "Scheduled",
    shortLabel: "Scheduled",
    description: "Standard planned seminars, workshops & fairs",
    dotClass: "bg-blue-500",
    bgLightClass: "bg-blue-50 dark:bg-blue-950/40",
    textColorClass: "text-blue-700 dark:text-blue-300",
    borderClass: "border-blue-200 dark:border-blue-800",
    badgeClass:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300",
  },
  purple: {
    color: "purple",
    label: "Advisory / Meeting",
    shortLabel: "Advisory",
    description: "1-on-1 consultations, admissions advising & meetings",
    dotClass: "bg-purple-500",
    bgLightClass: "bg-purple-50 dark:bg-purple-950/40",
    textColorClass: "text-purple-700 dark:text-purple-300",
    borderClass: "border-purple-200 dark:border-purple-800",
    badgeClass:
      "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-950 dark:text-purple-300",
  },
};

export function extractEventColor(
  description: string | null | undefined,
  status?: string,
): TEventColor {
  if (description) {
    const match = description.match(/\[(?:color|stage|priority):([a-z]+)\]/i);
    if (match && COLORS.includes(match[1].toLowerCase() as TEventColor)) {
      return match[1].toLowerCase() as TEventColor;
    }
  }
  if (status === "ACTIVE") return "green";
  if (status === "COMPLETED") return "blue";
  if (status === "CANCELLED") return "red";
  return "blue";
}

export function cleanEventDescription(
  description: string | null | undefined,
): string {
  if (!description) return "";
  return description
    .replace(/\s*\[(?:color|stage|priority):[a-z]+\]\s*/gi, "")
    .trim();
}

export function tagEventDescription(
  description: string | null | undefined,
  color: TEventColor,
): string {
  const clean = cleanEventDescription(description);
  return clean ? `${clean}\n\n[stage:${color}]` : `[stage:${color}]`;
}
