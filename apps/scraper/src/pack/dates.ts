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
          g.items.map(
            (i): ImportantDate => ({
              id: i.id,
              topic: i.topic,
              text: i.dateText,
              ...(i.interval ? { from: i.interval.startDate, to: i.interval.endDate } : {}),
              category: s.category,
              effect: i.effect,
              ...(g.label ? { group: g.label } : {}),
            }),
          ),
        ),
      ),
    })),
  };
}

/** "Reading week. No classes in programs at…" is just "Reading week". */
const shortName = (topic: string) => topic.split(/\.\s|\s\(/)[0].replace(/\.$/, "");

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
  return {
    breaks: all.flatMap((i) =>
      i.effect === "no_classes" && i.interval
        ? {
            from: i.interval.startDate,
            to: i.interval.endDate,
            name: shortName(i.topic),
            nameFr: shortName(french.get(i.id) ?? i.topic),
          }
        : [],
    ),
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
