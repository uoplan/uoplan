/** Says how often a class meets. */

import type { Pattern } from "@uoplan/planner";
import { date } from "./format.ts";
import type { Language } from "./text.ts";

/** "every 2 weeks", or "" for a class that meets every week. */
export function patternText(language: Language, pattern: Pattern): string {
  const on = (iso: string) => date(language, iso);
  const en = language === "en";
  switch (pattern.kind) {
    case "weekly":
      return "";
    case "every2":
      return en ? "every 2 weeks" : "aux 2 semaines";
    case "from":
      return en ? `from ${on(pattern.date)}` : `dès le ${on(pattern.date)}`;
    case "until":
      return en ? `until ${on(pattern.date)}` : `jusqu’au ${on(pattern.date)}`;
    case "between":
      return `${on(pattern.from)} ${en ? "to" : "au"} ${on(pattern.to)}`;
    case "except":
      return `${en ? "not" : "sauf"} ${listOf(language, pattern.dates.map(on))}`;
    case "dates": {
      if (pattern.dates.length > 2) return `${pattern.dates.length} dates`;
      const dates = listOf(language, pattern.dates.map(on));
      return en ? `${dates} only` : `${dates} seulement`;
    }
  }
}

/** The same in a few letters, for a narrow screen. */
export function shortPattern(language: Language, pattern: Pattern): string {
  const on = (iso: string) => date(language, iso);
  switch (pattern.kind) {
    case "weekly":
      return "";
    case "every2":
      return language === "en" ? "2 wks" : "2 sem.";
    case "from":
      return `${on(pattern.date)}+`;
    case "until":
      return `→ ${on(pattern.date)}`;
    case "between":
      return on(pattern.from);
    case "except":
      return language === "en" ? "varies" : "varie";
    case "dates":
      return pattern.dates.length === 1 ? on(pattern.dates[0]) : `${pattern.dates.length} dates`;
  }
}

/** "A, B and C" */
export const listOf = (language: Language, items: string[], type: "and" | "or" = "and"): string =>
  new Intl.ListFormat(language, { type: type === "or" ? "disjunction" : "conjunction" }).format(
    items,
  );
