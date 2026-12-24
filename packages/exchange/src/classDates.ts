/** The days a class is really held, given a term's breaks and makeup days. */

import type { IsoDate, Meeting, Term } from "@uoplan/data/schema";

const DAY = 86_400_000;

export const addDays = (date: IsoDate, days: number): IsoDate =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

export const daysBetween = (from: IsoDate, to: IsoDate): number =>
  (Date.parse(to) - Date.parse(from)) / DAY;

export interface ClassDates {
  /** Oldest first, on the meeting's own weekday. */
  regular: IsoDate[];
  /** Classes held on another day instead. */
  moved: { from: IsoDate; to: IsoDate }[];
}

export function classDates([day, , , weeks]: Meeting, term: Term): ClassDates {
  const planned: IsoDate[] = [];
  for (let week = 0; week < 32; week++) {
    if ((weeks >>> week) & 1) planned.push(addDays(term.firstMonday, week * 7 + day));
  }
  const moves = term.makeups.filter((m) => m.day === day && planned.includes(m.cancelled));
  return {
    regular: planned.filter(
      (date) =>
        !term.breaks.some((b) => b.from <= date && date <= b.to) &&
        // A makeup day follows the cancelled day's timetable instead of its own.
        !term.makeups.some((m) => m.cancelled === date || m.heldOn === date),
    ),
    moved: moves.map((m) => ({ from: m.cancelled, to: m.heldOn })),
  };
}
