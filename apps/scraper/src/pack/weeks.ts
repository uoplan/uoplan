/** Dates of a term as week numbers: bit n of a mask is week n. */

import type { IsoDate } from "@uoplan/data/schema";

const DAY = 86_400_000;
const MAX_WEEKS = 32;

const toDay = (iso: IsoDate): number => Date.parse(`${iso}T00:00:00Z`) / DAY;
const toIso = (day: number): IsoDate => new Date(day * DAY).toISOString().slice(0, 10);
/** Monday is 0. The epoch was a Thursday. */
const weekday = (day: number): number => (((day + 3) % 7) + 7) % 7;

export interface Weeks {
  firstMonday: IsoDate;
  weeks: number;
  starts: IsoDate;
  ends: IsoDate;
}

function mostCommon(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** Weeks covering every class of a term, given all its `[first, last]` meeting dates. */
export function termWeeks(ranges: [IsoDate, IsoDate][], regular?: [IsoDate, IsoDate]): Weeks {
  if (ranges.length === 0 && !regular) throw new Error("A term needs at least one date");
  const starts = regular?.[0] ?? mostCommon(ranges.map((r) => r[0]));
  const ends = regular?.[1] ?? mostCommon(ranges.map((r) => r[1]));
  const middle = toDay(starts);
  // A class that began months before (a thesis, a typo) must not stretch the term.
  const days = ranges.map((r) => r.map(toDay)).filter(([a]) => middle - a <= 5 * 7);
  const from = Math.min(middle, ...days.map(([a]) => a));
  const monday = from - weekday(from);
  // Pharmacy lists classes of the winter in the fall, so all that fit in a mask are kept.
  const last = Math.max(toDay(ends), ...days.map(([, b]) => b));
  const weeks = Math.min(MAX_WEEKS, Math.floor((last - monday) / 7) + 1);
  return { firstMonday: toIso(monday), weeks, starts, ends };
}

/** A break of a week, during which "every second week" stands still. */
const isLong = ({ from, to }: { from: IsoDate; to: IsoDate }) => toDay(to) - toDay(from) >= 3;

/** Every second week of a mask, from its first one. A week off is not counted. */
export function everySecond(
  term: Weeks,
  day: number,
  mask: number,
  breaks: { from: IsoDate; to: IsoDate }[],
): number {
  const off = breaks
    .filter(isLong)
    .reduce((weeks, { from, to }) => weeks | weekMask(term, day, from, to), 0);
  let kept = 0;
  let turn = true;
  for (let week = 0; week < term.weeks; week++) {
    const bit = 1 << week;
    if (!(mask & bit) || off & bit) continue;
    if (turn) kept |= bit;
    turn = !turn;
  }
  return kept >>> 0;
}

/** Weeks in which `day` falls between two dates, inclusive. */
export function weekMask(term: Weeks, day: number, from: IsoDate, to: IsoDate): number {
  const first = toDay(term.firstMonday) + day;
  let mask = 0;
  for (let week = 0; week < term.weeks; week++) {
    const date = first + week * 7;
    if (date >= toDay(from) && date <= toDay(to)) mask |= 1 << week;
  }
  return mask >>> 0;
}
