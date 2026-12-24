import type { IsoDate } from "@uoplan/data/schema";

const weekday = (iso: IsoDate): number => new Date(`${iso}T00:00:00Z`).getUTCDay();
const two = (n: number): string => String(n).padStart(2, "0");

/** From the second Sunday of March to the first one of November. */
function isDaylightTime(date: IsoDate): boolean {
  const year = date.slice(0, 4);
  const from = `${year}-03-${two(14 - weekday(`${year}-03-14`))}`;
  const to = `${year}-11-${two(7 - weekday(`${year}-11-07`))}`;
  return from <= date && date < to;
}

/**
 * A time of day at the schools, wherever the phone is. Both are on Eastern time.
 * This does not hold at night when the clocks change, when there are no classes.
 */
export const schoolTime = (date: IsoDate, minutes: number): Date =>
  new Date(
    `${date}T${two(Math.floor(minutes / 60))}:${two(minutes % 60)}:00${isDaylightTime(date) ? "-04:00" : "-05:00"}`,
  );

/** The day it is at the schools. */
export function schoolDay(now = new Date()): IsoDate {
  const day = (hoursBehind: number) =>
    new Date(now.getTime() - hoursBehind * 3_600_000).toISOString().slice(0, 10);
  const winterDay = day(5);
  return isDaylightTime(winterDay) ? day(4) : winterDay;
}
