/**
 * Remembers where the student put each class.
 *
 * Moving one class can push another course aside. That one is not where the student
 * wants it, so it goes back as soon as there is room: a class that is moved and then
 * moved back leaves everything as it was.
 */

import type { CourseCode, Meeting } from "@uoplan/data/schema";
import { sectionsOf } from "./calendar.ts";
import type { Snapshots } from "./calendar.ts";
import type { Timetable } from "./engine.ts";

type Sections = Record<string, string>;

interface Home {
  /** Where the course was put, or found, and then each place it was pushed on to. */
  trail: Sections[];
  /** The section last chosen of each type. Not all of them have to go together. */
  chosen: Sections;
}

/** Timetables remembered, to tell between ways that are as good. */
const EARLIER = 20;

/** Less than a step, however many courses there are. */
const TIE = 0.001;

/** Places remembered for one course: the first, and the latest ones. */
const TRAIL = 5;

export interface Homes {
  /** The timetable they belong to. A course that is elsewhere by now has a new home. */
  timetable: Timetable;
  /** Those the courses were in before, the latest last. */
  earlier: Timetable[];
  of: Record<CourseCode, Home>;
}

export const sameSections = (a: Sections | undefined, b: Sections | undefined): boolean => {
  const [x, y] = [Object.entries(a ?? {}), b ?? {}];
  return x.length === Object.keys(y).length && x.every(([type, id]) => y[type] === id);
};

export function homesIn(timetable: Timetable, before: Homes | null): Homes {
  const stays = (code: CourseCode) =>
    before && sameSections(before.timetable[code], timetable[code]) && before.of[code];
  const of = Object.fromEntries(
    Object.entries(timetable).map(([code, sections]) => {
      return [code, stays(code) || { trail: [sections], chosen: sections }];
    }),
  );
  return { timetable, earlier: before?.earlier ?? [], of };
}

/** How far a course is from its home: the places it was pushed on to since. */
export function distance({ of }: Homes, code: CourseCode, sections: Sections): number {
  const trail = of[code]?.trail ?? [];
  const at = trail.findIndex((place) => sameSections(place, sections));
  return at < 0 ? trail.length : at;
}

/** After other courses had to move, or could go back. */
export function follow(homes: Homes, timetable: Timetable): Homes {
  const of = Object.fromEntries(
    Object.entries(timetable).map(([code, sections]) => {
      const home = homes.of[code] ?? { trail: [], chosen: sections };
      const way = home.trail.slice(0, distance(homes, code, sections));
      const latest = way.slice(1).slice(2 - TRAIL);
      return [code, { ...home, trail: [...way.slice(0, 1), ...latest, sections] }];
    }),
  );
  return { timetable, earlier: [...homes.earlier, homes.timetable].slice(-EARLIER), of };
}

/** After the student chose sections of a course. `type`: only that one was meant. */
export function settleIn(
  homes: Homes,
  code: CourseCode,
  timetable: Timetable,
  type?: string,
): Homes {
  const next = follow(homes, timetable);
  const sections = timetable[code];
  const chosen = type
    ? { ...sections, ...homes.of[code]?.chosen, [type]: sections[type] }
    : sections;
  return { ...next, of: { ...next.of, [code]: { trail: [sections], chosen } } };
}

const clash = (a: Meeting, b: Meeting) =>
  a[0] === b[0] && a[1] < b[2] && b[1] < a[2] && (a[3] & b[3]) !== 0;

const areClear = (a: Meeting[], b: Meeting[]) => !a.some((x) => b.some((y) => clash(x, y)));

const meetingsOf = (code: CourseCode, sections: Sections, snapshots: Snapshots): Meeting[] =>
  sectionsOf({ [code]: sections }, snapshots, code).flatMap((s) => s.meetings);

/** Whether no two courses of a timetable overlap. */
export function isClear(timetable: Timetable, snapshots: Snapshots): boolean {
  const all = Object.entries(timetable).map(([code, own]) => meetingsOf(code, own, snapshots));
  return all.every((own, i) => all.slice(i + 1).every((other) => areClear(own, other)));
}

/**
 * Brings the courses that were pushed aside as near to their homes as there is room.
 * `isAllowed` tells which places a course may have besides the one it is given. `code` was
 * put where it is: of ways that are as near, the one from when it was there before is taken,
 * or else the last one.
 */
export function goHome(
  timetable: Timetable,
  homes: Homes,
  snapshots: Snapshots,
  isAllowed: (code: CourseCode, sections: Sections) => boolean,
  code?: CourseCode,
): Timetable {
  const before = code
    ? (homes.earlier.findLast((other) => sameSections(other[code], timetable[code])) ??
      homes.earlier.at(-1))
    : undefined;
  /** Where else a course may go. */
  const placesFor = (course: CourseCode): Sections[] => {
    const known = [...(homes.of[course]?.trail ?? []), before?.[course] ?? timetable[course]];
    return known.filter(
      (sections, i) =>
        !sameSections(sections, timetable[course]) &&
        known.findIndex((other) => sameSections(other, sections)) === i &&
        isAllowed(course, sections),
    );
  };
  const others = new Map(
    Object.keys(timetable)
      .filter((course) => course !== code)
      .map((course) => [course, placesFor(course)]),
  );
  const movable = Object.keys(timetable).filter((course) => others.get(course)?.length);
  if (movable.length === 0) return timetable;
  const fixed = Object.keys(timetable)
    .filter((course) => !movable.includes(course))
    .flatMap((course) => meetingsOf(course, timetable[course], snapshots));
  const choices = movable.map((course) => {
    const given = timetable[course];
    return [...(others.get(course) ?? []), given]
      .map((sections) => ({
        sections,
        meetings: meetingsOf(course, sections, snapshots),
        steps:
          distance(homes, course, sections) +
          (before && !sameSections(before[course], sections) ? TIE : 0),
      }))
      .filter(({ sections, meetings }) => sections === given || areClear(meetings, fixed));
  });

  // Two that changed places can only go back together, so all combinations are tried.
  type Way = (typeof choices)[number][number];
  let best: Way[] = [];
  let least = Infinity;
  const attempt = (chosen: Way[], steps: number): void => {
    if (steps >= least) return;
    if (chosen.length === choices.length) {
      best = chosen;
      least = steps;
      return;
    }
    for (const way of choices[chosen.length]) {
      if (chosen.every(({ meetings }) => areClear(meetings, way.meetings))) {
        attempt([...chosen, way], steps + way.steps);
      }
    }
  };
  attempt([], 0);
  return {
    ...timetable,
    ...Object.fromEntries(best.map(({ sections }, i) => [movable[i], sections])),
  };
}
