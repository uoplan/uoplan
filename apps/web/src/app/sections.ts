/** Says when a section meets. */

import type { Meeting, Section } from "@uoplan/data/schema";
import { sectionsOf } from "@uoplan/planner";
import type { Plan } from "@uoplan/planner";
import { date, dayName, time } from "./format.ts";
import type { Language } from "./text.ts";

/** "Tue, Thu 13:00" or, when the times differ, "Tue 13:00, Thu 14:30" */
function timesText(language: Language, meetings: readonly Meeting[]): string {
  const byTime = new Map<number, number[]>();
  for (const [day, start] of meetings) {
    const days = byTime.get(start) ?? [];
    if (!days.includes(day)) days.push(day);
    byTime.set(start, days);
  }
  return [...byTime]
    .map(([start, days]) => {
      const names = days.sort((a, b) => a - b).map((day) => dayName(language, day, "short"));
      return `${names.join(", ")} ${time(start)}`;
    })
    .join(", ");
}

const NO_TIMES = {
  en: { online: "Online, no set class time", none: "No set class time" },
  fr: { online: "En ligne, sans horaire fixe", none: "Sans horaire fixe" },
} as const;

export const sectionTimes = (language: Language, section: Section): string =>
  section.meetings.length > 0
    ? timesText(language, section.meetings)
    : [
        NO_TIMES[language][section.online ? "online" : "none"],
        section.dates && section.dates.map((day) => date(language, day)).join(" – "),
      ]
        .filter(Boolean)
        .join(", ");

/** The times of a chosen course's first kind of class, usually its lectures. */
export function courseTimes(language: Language, plan: Plan, code: string): string {
  const sections = sectionsOf(plan.timetable, plan.snapshots, code);
  const main = sections.find((s) => s.meetings.length > 0) ?? sections[0];
  return main ? sectionTimes(language, main) : "";
}
