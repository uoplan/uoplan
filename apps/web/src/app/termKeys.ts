/** Terms as the degree keeps them, "2027 fall", also those without timetables yet. */

import type { Season, TermId } from "@uoplan/data/schema";

export type TermKey = string;

export interface Slot {
  season: Season;
  year: number;
}

const ORDER: readonly Season[] = ["winter", "summer", "fall"];
/** About when a term's classes are over, as month and day. */
const ENDS: Record<Season, string> = { winter: "04-15", summer: "08-20", fall: "12-10" };

export const keyOf = ({ season, year }: Slot): TermKey => `${year} ${season}`;

export function slotOf(key: TermKey): Slot {
  const [year, season] = key.split(" ");
  return { year: Number(year), season: ORDER.find((s) => s === season) ?? "fall" };
}

/** Negative when `a` comes first. */
export function compareTerms(a: TermKey, b: TermKey): number {
  const [x, y] = [slotOf(a), slotOf(b)];
  return x.year - y.year || ORDER.indexOf(x.season) - ORDER.indexOf(y.season);
}

/** The next fall or winter. */
export function nextTerm(key: TermKey): TermKey {
  const { season, year } = slotOf(key);
  return season === "fall" ? `${year + 1} winter` : `${year} fall`;
}

export function isOver(key: TermKey, today: Date): boolean {
  const { season, year } = slotOf(key);
  return today.toISOString().slice(0, 10) > `${year}-${ENDS[season]}`;
}

/** The year in which the school year of a day began. */
export const schoolYear = (today: Date): number =>
  today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;

/** The term of a transcript's number: "2269" is the fall of 2026. */
export function keyOfId(id: TermId): TermKey | undefined {
  const season = ({ 1: "winter", 5: "summer", 9: "fall" } as const)[id.at(-1) ?? ""];
  return season && keyOf({ season, year: 1800 + Number(id.slice(0, -1)) });
}
