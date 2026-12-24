/** Puts a timetable's classes on a week. */

import type { Course } from "@uoplan/data";
import type { CourseCode, Meeting, People, Section, Term } from "@uoplan/data/schema";
import { termOf } from "@uoplan/data/term";
import type { Timetable } from "./engine.ts";
import { heldIn, patternOf } from "./weeks.ts";
import type { Pattern, WeekFacts } from "./weeks.ts";

/** What a saved timetable remembers of a course, enough to draw it offline. */
export interface CourseSnapshot extends Pick<Course, "title" | "credits"> {
  sections: Section[];
  people: People;
}

export type Snapshots = Record<CourseCode, CourseSnapshot>;

/** One class on the calendar. */
export interface ClassSlot {
  key: string;
  course: CourseCode;
  type: string;
  section: string;
  day: number;
  start: number;
  end: number;
  online: boolean;
  pattern: Pattern;
  /** False for a class that is not held in the week shown. */
  held: boolean;
  /** Classes side by side at the same time: this one's position, and how many. */
  lane: number;
  lanes: number;
}

export const sectionsOf = (timetable: Timetable, snapshots: Snapshots, code: CourseCode) =>
  (snapshots[code]?.sections ?? []).filter((s) => timetable[code]?.[s.type] === s.id);

export function allMeetings(timetable: Timetable, snapshots: Snapshots): Meeting[] {
  return Object.keys(timetable).flatMap((code) =>
    sectionsOf(timetable, snapshots, code).flatMap((s) => s.meetings),
  );
}

/** The classes of the usual week, or of one particular week. */
export function classSlots(
  term: Term,
  timetable: Timetable,
  snapshots: Snapshots,
  week?: WeekFacts,
): ClassSlot[] {
  const slots: ClassSlot[] = [];
  for (const code of Object.keys(timetable)) {
    const own = termOf(term, code);
    for (const { id, type, meetings } of sectionsOf(timetable, snapshots, code)) {
      const held = week && heldIn(own, week, meetings);
      for (const meeting of meetings) {
        const pattern = patternOf(own, meeting);
        const [day, start, end, , online] = meeting;
        const slot = { course: code, type, section: id, start, end, online: online === 1, pattern };
        const days = held?.filter((h) => h.meeting === meeting).map((h) => h.day);
        const add = (on: number, isHeld: boolean) =>
          slots.push({
            ...slot,
            key: [code, type, id, meeting[0], start, meeting[3], on].join("|"),
            day: on,
            held: isHeld,
            lane: 0,
            lanes: 1,
          });
        if (!days) add(day, true);
        else {
          for (const on of days) add(on, true);
          // A class missing this week stays as an outline, but a one-off does not.
          if (!days.includes(day) && pattern.kind !== "dates") add(day, false);
        }
      }
    }
  }
  return assignLanes(slots);
}

interface Laned {
  day: number;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}

/** Puts what overlaps side by side. */
export function assignLanes<T extends Laned>(slots: T[]): T[] {
  slots.sort((a, b) => a.day - b.day || a.start - b.start || b.end - a.end);
  let group: T[] = [];
  let groupEnd = 0;
  const close = () => {
    const lanes = Math.max(0, ...group.map((s) => s.lane + 1));
    for (const s of group) s.lanes = lanes;
    group = [];
    groupEnd = 0;
  };
  for (const slot of slots) {
    if (group.length > 0 && (slot.day !== group[0].day || slot.start >= groupEnd)) close();
    const taken = new Set(group.filter((s) => s.end > slot.start).map((s) => s.lane));
    while (taken.has(slot.lane)) slot.lane++;
    group.push(slot);
    groupEnd = Math.max(groupEnd, slot.end);
  }
  close();
  return slots;
}

/** Hours to draw, in minutes: at least 8:00 to 18:00, whole hours. */
export function hoursShown(slots: readonly { start: number; end: number }[]): [number, number] {
  const from = Math.min(8 * 60, ...slots.map((s) => s.start));
  const to = Math.max(18 * 60, ...slots.map((s) => s.end));
  return [Math.floor(from / 60) * 60, Math.ceil(to / 60) * 60];
}

/** Monday to Friday, plus the weekend when it has classes. */
export function daysShown(slots: readonly { day: number }[]): number[] {
  const last = Math.max(4, ...slots.map((s) => s.day));
  return Array.from({ length: last + 1 }, (_, day) => day);
}
