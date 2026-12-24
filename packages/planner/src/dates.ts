/** Calendar days as whole numbers, so that time zones never matter. */

import type { IsoDate } from "@uoplan/data/schema";

const DAY = 86_400_000;

export const toDay = (iso: IsoDate): number => Date.parse(`${iso}T00:00:00Z`) / DAY;
export const toIso = (day: number): IsoDate => new Date(day * DAY).toISOString().slice(0, 10);

/** Today's date where the student is. */
export function today(now = new Date()): IsoDate {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
