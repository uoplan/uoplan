/** The words of a link preview, in the language of whoever shared the timetable. */

import type { Season } from "@uoplan/data/schema";
import { SCHOOLS } from "@uoplan/data/school";
import { pastTerm } from "@uoplan/data/term";
import type { SharedTimetable } from "@uoplan/exchange/share";

export type Language = "en" | "fr";

export const languageOf = (url: URL): Language =>
  url.searchParams.get("l") === "fr" ? "fr" : "en";

interface Words {
  seasons: Record<Season, string>;
  days: string[];
  timetable: (term: string) => string;
  courses: (count: number) => string;
  credits: (count: number) => string;
}

export const WORDS: Record<Language, Words> = {
  en: {
    seasons: { fall: "Fall", winter: "Winter", summer: "Summer" },
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    timetable: (term) => `${term} timetable`,
    courses: (count) => `${count} course${count === 1 ? "" : "s"}`,
    credits: (count) => `${count} credit${count === 1 ? "" : "s"}`,
  },
  fr: {
    seasons: { fall: "Automne", winter: "Hiver", summer: "Été" },
    days: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
    timetable: (term) => `Horaire, ${term.toLowerCase()}`,
    courses: (count) => `${count} cours`,
    credits: (count) => `${String(count).replace(".", ",")} crédit${count < 2 ? "" : "s"}`,
  },
};

/** "2271" → "Winter 2027" */
export function termName(id: string, language: Language): string {
  const { season, year } = pastTerm(id);
  return `${WORDS[language].seasons[season]} ${year}`;
}

/** The two lines of text beside the picture. */
export function describe(shared: SharedTimetable, language: Language) {
  const { school, term, timetable, title } = shared;
  return {
    title: title?.slice(0, 80) || WORDS[language].timetable(termName(term, language)),
    description: [SCHOOLS[school].shortName, Object.keys(timetable).join(", ")]
      .filter(Boolean)
      .join(" · "),
  };
}
