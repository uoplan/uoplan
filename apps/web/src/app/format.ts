/** Times, dates and numbers as people read them. */

import { LETTER_POINTS, LETTERS } from "@uoplan/data/schema";
import type { Faculty, IsoDate, Letter, Season, Subject, Term } from "@uoplan/data/schema";
import type { Language } from "./text.ts";

/** 810 → "13:30" */
export const time = (minutes: number): string =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

const LOCALE = { en: "en-CA", fr: "fr-CA" } as const;
const formats = new Map<string, Intl.DateTimeFormat>();

function format(language: Language, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = language + JSON.stringify(options);
  let made = formats.get(key);
  if (!made) {
    made = new Intl.DateTimeFormat(LOCALE[language], { ...options, timeZone: "UTC" });
    formats.set(key, made);
  }
  return made;
}

/** `date("en", "2027-01-11", { month: "short", day: "numeric" })` → "Jan 11" */
export const date = (
  language: Language,
  iso: IsoDate,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
): string =>
  format(language, options)
    .format(new Date(`${iso}T00:00:00Z`))
    .replace(".", "");

/** Monday is 0. */
export const dayName = (
  language: Language,
  day: number,
  weekday: "long" | "short" = "long",
): string => date(language, `2024-01-0${day + 1}`, { weekday });

const SEASONS = {
  en: { fall: "Fall", winter: "Winter", summer: "Summer" },
  fr: { fall: "Automne", winter: "Hiver", summer: "Été" },
} as const;

/** "Winter 2027" */
export const termName = (language: Language, term: { season: Season; year: number }): string =>
  `${SEASONS[language][term.season]} ${term.year}`;

/** "F25", as students write it. */
export const shortTerm = (language: Language, term: { season: Season; year: number }): string =>
  `${SEASONS[language][term.season][0]}${String(term.year).slice(2)}`;

export const seasonName = (language: Language, season: Season): string => SEASONS[language][season];

export const number = (language: Language, value: number, digits = 0): string =>
  new Intl.NumberFormat(LOCALE[language], { maximumFractionDigits: digits }).format(value);

export const percent = (language: Language, share: number): string =>
  new Intl.NumberFormat(LOCALE[language], { style: "percent" }).format(share);

/** The letter closest to an average grade, given times 100: 745 → "B+". */
export function letter(average: number): Letter {
  const gap = LETTER_POINTS.map((points) => Math.abs(points * 100 - average));
  return LETTERS[gap.indexOf(Math.min(...gap))];
}

/** 42 → "4.2" */
export const rating = (language: Language, tenths: number): string =>
  new Intl.NumberFormat(LOCALE[language], { minimumFractionDigits: 1 }).format(tenths / 10);

/** Of a course taught in both languages: "Projet de recherche / Honours Project". */
export function titleIn(language: Language, { title }: { title: string }): string {
  const parts = title.split(" / ");
  if (parts.length % 2 > 0) return title;
  const half = parts.length / 2;
  return (language === "fr" ? parts.slice(0, half) : parts.slice(half)).join(" / ");
}

/** The name in the reader's language. */
export const nameIn = (
  language: Language,
  named: Pick<Subject | Faculty | Term["breaks"][number], "name" | "nameFr">,
): string => (language === "fr" ? named.nameFr : named.name);
