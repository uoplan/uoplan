/**
 * What happens in each week of a term.
 *
 * A class carries a mask of the weeks it meets. Most meet every week; the rest
 * get a short description ("every 2 weeks", "from Feb 1") so that a term fits on
 * one drawing.
 */

import type { IsoDate, Meeting, Term } from "@uoplan/data/schema";
import { toDay, toIso } from "./dates.ts";

export type Pattern =
  | { kind: "weekly" }
  | { kind: "every2"; from: IsoDate }
  | { kind: "from"; date: IsoDate }
  | { kind: "until"; date: IsoDate }
  | { kind: "between"; from: IsoDate; to: IsoDate }
  | { kind: "except"; dates: IsoDate[] }
  | { kind: "dates"; dates: IsoDate[] };

export const dateOf = (term: Term, week: number, day: number): IsoDate =>
  toIso(toDay(term.firstMonday) + week * 7 + day);

const onBreak = (term: Term, date: IsoDate) =>
  term.breaks.some((b) => date >= b.from && date <= b.to);

/** Weeks in which a class really meets, breaks left out. */
export function classWeeks(term: Term, [day, , , weeks]: Meeting): number[] {
  return range(term.weeks).filter(
    (week) => (weeks >>> week) & 1 && !onBreak(term, dateOf(term, week, day)),
  );
}

/** Weeks in which a normal class on this day would meet. */
function regularWeeks(term: Term, day: number): number[] {
  return range(term.weeks).filter((week) => {
    const date = dateOf(term, week, day);
    return date >= term.starts && date <= term.ends && !onBreak(term, date);
  });
}

export function patternOf(term: Term, meeting: Meeting): Pattern {
  const day = meeting[0];
  const regular = regularWeeks(term, day);
  const met = classWeeks(term, meeting);
  const dates = met.map((week) => dateOf(term, week, day));
  if (met.length <= 2 && regular.length > 2) return { kind: "dates", dates };

  // Dates before or after the regular term do not make a class unusual.
  const skipped = regular.filter((week) => !met.includes(week));
  if (skipped.length === 0) return { kind: "weekly" };
  const first = dates[0];
  const last = dates.at(-1)!;
  const inside = skipped.filter((week) => week > met[0] && week < met.at(-1)!);
  if (inside.length === 0) {
    const late = skipped.some((week) => week < met[0]);
    const early = skipped.some((week) => week > met.at(-1)!);
    if (late && early) return { kind: "between", from: first, to: last };
    return late ? { kind: "from", date: first } : { kind: "until", date: last };
  }
  // Alternate weeks, counted on the calendar or with breaks left out. One slip is fine.
  const slips = met.slice(1).filter((week, i) => {
    let next = met[i] + 2;
    while (next < week && !regular.includes(next)) next += 2;
    return week !== next && regular.indexOf(week) - regular.indexOf(met[i]) !== 2;
  });
  if (met.length >= 3 && slips.length <= (met.length > 4 ? 1 : 0)) {
    return { kind: "every2", from: first };
  }
  if (inside.length <= 2 && inside.length === skipped.length) {
    return { kind: "except", dates: inside.map((week) => dateOf(term, week, day)) };
  }
  return { kind: "dates", dates };
}

export interface Held {
  /** The day it is held on in this week, which a make-up day can change. */
  day: number;
  meeting: Meeting;
}

export interface WeekFacts {
  week: number;
  monday: IsoDate;
  /** Holidays and breaks that touch this week. */
  breaks: Term["breaks"];
  /** Days that follow another day's timetable. */
  makeups: Term["makeups"];
}

/** Weeks worth showing: the regular term, stretched to include every class. */
export function termWeeks(term: Term, meetings: readonly Meeting[]): WeekFacts[] {
  const used = [
    ...range(7).flatMap((day) => regularWeeks(term, day)),
    ...meetings.flatMap((m) => classWeeks(term, m)),
  ];
  const from = Math.min(...used);
  const to = Math.max(...used);
  return range(to - from + 1).map((i) => {
    const week = from + i;
    const monday = dateOf(term, week, 0);
    const friday = dateOf(term, week, 4);
    const inWeek = (date: IsoDate) => date >= monday && date <= dateOf(term, week, 6);
    return {
      week,
      monday,
      breaks: term.breaks.filter((b) => b.from <= friday && b.to >= monday && b.from <= term.ends),
      makeups: term.makeups.filter((m) => inWeek(m.heldOn)),
    };
  });
}

/** The classes held in one week, with cancelled days moved to their make-up day. */
export function heldIn(term: Term, facts: WeekFacts, meetings: readonly Meeting[]): Held[] {
  const held = meetings
    .filter((m) => classWeeks(term, m).includes(facts.week))
    // A make-up day follows the cancelled day's timetable instead of its own.
    .filter(
      (m) => !facts.makeups.some((makeup) => makeup.heldOn === dateOf(term, facts.week, m[0])),
    )
    .map((meeting): Held => ({ day: meeting[0], meeting }));
  for (const makeup of facts.makeups) {
    const day = toDay(makeup.heldOn) - toDay(facts.monday);
    const cancelled = (toDay(makeup.cancelled) - toDay(term.firstMonday)) / 7;
    for (const meeting of meetings) {
      const meets = (meeting[3] >>> Math.floor(cancelled)) & 1;
      if (meeting[0] === makeup.day && meets) held.push({ day, meeting });
    }
  }
  return held;
}

const range = (n: number): number[] => Array.from({ length: Math.max(0, n) }, (_, i) => i);
