/** Important dates, and the parts of them that change which classes are held. */

import type { DatesFile, ImportantDate, Season, Term } from "@uoplan/data/schema";
import type { SourceDate, SourceDates } from "./source.ts";

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export const season = (raw: string): Season =>
  raw.includes("summer") || raw.includes("spring") ? "summer" : raw === "fall" ? "fall" : "winter";

type SourceTerm = SourceDates["terms"][number];

const items = (term: SourceTerm): SourceDate[] =>
  term.sections.flatMap((s) => s.groups.flatMap((g) => g.items));

export function packDates(source: SourceDates): DatesFile {
  return {
    source: source.sourceUrl,
    terms: source.terms.map((t) => ({
      id: t.termId ?? null,
      season: season(t.season),
      year: t.year,
      dates: t.sections.flatMap((s) =>
        s.groups.flatMap((g) =>
          g.items.map((i): ImportantDate => ({
            id: i.id,
            topic: i.topic,
            text: i.dateText,
            ...(i.interval ? { from: i.interval.startDate, to: i.interval.endDate } : {}),
            category: s.category,
            effect: i.effect,
            ...(g.label ? { group: g.label } : {}),
          })),
        ),
      ),
    })),
  };
}

/** "Reading week. No classes in programs at…" is just "Reading week". */
const shortName = (topic: string) => topic.split(/\.\s|\s\(|\s:\s/)[0].replace(/\.$/, "");

/** Carleton only writes its dates in English. */
const FRENCH: Record<string, string> = {
  "Statutory holiday": "Jour férié",
  "Fall break, no classes": "Semaine de relâche, aucun cours",
  "Winter break, no classes": "Semaine de relâche, aucun cours",
  "No classes or examinations take place": "Aucun cours ni examen",
  "University closed": "Université fermée",
  "Classes paused": "Pause des cours",
};

const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** A closure that ends at 8:45 a.m. does not take that day's classes. */
function lastDay({ endDate, endMinutes = 1440 }: NonNullable<SourceDate["interval"]>): string {
  if (endMinutes > 10 * 60) return endDate;
  return addDays(endDate, -1);
}

/**
 * Whose classes go on during a break, as uOttawa words it, and the subjects of their courses.
 * The MD program is not in the timetable.
 */
const EXCEPTIONS: [RegExp, string[]][] = [
  [/\bexcept Common Law\b/i, ["CML"]],
  [/\bNo reading week for:.*\bFaculty of Education\b/is, ["EDU", "PED"]],
];

/** "Reading week. No classes in Law (except Common Law)…" → ["CML"] */
export const heldAnyway = (topic: string): string[] =>
  EXCEPTIONS.flatMap(([pattern, subjects]) => (pattern.test(topic) ? subjects : []));

/**
 * Carleton's full summer classes stop between the early and the late ones. The other classes
 * have none then, so it is a break for all.
 */
function summerPause(all: SourceDate[]): Pick<Term, "breaks">["breaks"] {
  const date = (pattern: RegExp) => all.find((i) => pattern.test(i.topic))?.interval?.startDate;
  const last = date(/^last day of early summer classes/i);
  const again = date(/\bfull summer classes resume\.?$/i);
  if (!last || !again) return [];
  const name = "Classes paused";
  return [{ from: addDays(last, 1), to: addDays(again, -1), name, nameFr: FRENCH[name] }];
}

export function daysOff(
  termId: string,
  dates: { en?: SourceDates; fr?: SourceDates },
): Pick<Term, "breaks" | "makeups"> {
  const term = dates.en?.terms.find((t) => t.termId === termId);
  if (!term) return { breaks: [], makeups: [] };
  const french = new Map(
    dates.fr?.terms
      .filter((t) => t.termId === termId)
      .flatMap(items)
      .map((i) => [i.id, i.topic]),
  );
  const all = items(term);
  const breaks = all.flatMap((i) => {
    if (i.effect !== "no_classes" || !i.interval) return [];
    const except = heldAnyway(i.topic);
    return {
      from: i.interval.startDate,
      to: lastDay(i.interval),
      name: shortName(i.topic),
      nameFr: FRENCH[shortName(i.topic)] ?? shortName(french.get(i.id) ?? i.topic),
      ...(except.length > 0 ? { except } : {}),
    };
  });
  return {
    breaks: [...breaks, ...summerPause(all)],
    makeups: all.flatMap((i) =>
      i.replacement
        ? {
            cancelled: i.replacement.cancelledDate,
            heldOn: i.replacement.replacementDate,
            day: DAYS.indexOf(i.replacement.sourceDay),
          }
        : [],
    ),
  };
}
