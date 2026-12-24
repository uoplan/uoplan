/** Guesses who will teach the sections that name nobody yet, from who taught the course. */

import { fold } from "@uoplan/data/words";
import { normalizeWhitespace } from "../shared/text.ts";
import type { SourceGrades, SourceSchedule, SourceSection, SourceTime } from "./source.ts";

/** Who last taught the course longer ago is not likely to do so again. */
const YEARS_BACK = 8;
const MOST = 4;

export interface Guess {
  name: string;
  legacyId?: number;
}

interface Teacher extends Guess {
  key: string;
  /** Of the last time. */
  year: number;
  fromGrades: boolean;
}

/** By course and name, everyone known to have taught the course. */
export type Teachers = Map<string, Map<string, Teacher>>;

const NOBODY = new Set(["", "staff", "tba", "to be announced", "tbd"]);

/** The same for "Frédéric Côté" and "frederic cote", and "" for nobody. */
function nameKey(name: string | null | undefined): string {
  const key = normalizeWhitespace(fold(name ?? ""));
  return NOBODY.has(key) ? "" : key;
}

/** Of a term number: 2271 at uOttawa and 202710 at Carleton are Winter 2027. */
function yearOf(termId: string | number): number | undefined {
  const year = /^2(\d\d)\d$|^20(\d\d)[123]0$/.exec(String(termId));
  return year ? 2000 + Number(year[1] ?? year[2]) : undefined;
}

/** Classes with a known instructor. */
function taughtTimes(course: SourceSchedule["schedules"][number]) {
  return Object.values(course.components)
    .flat()
    .flatMap((section) => section.times)
    .flatMap((time) => {
      const key = nameKey(time.instructor);
      return key ? [{ time, key, name: time.instructor!.trim() }] : [];
    });
}

export function pastTeachers(grades: SourceGrades[], schedules: SourceSchedule[]): Teachers {
  const teachers: Teachers = new Map();
  const add = (course: string, teacher: Teacher) => {
    const list = teachers.get(course) ?? new Map<string, Teacher>();
    teachers.set(course, list);
    const known = list.get(teacher.key);
    if (!known) {
      list.set(teacher.key, teacher);
      return;
    }
    // Grades have the better spelling, with accents.
    if (teacher.fromGrades && !known.fromGrades) {
      known.name = teacher.name;
      known.fromGrades = true;
    }
    known.legacyId ??= teacher.legacyId;
    known.year = Math.max(known.year, teacher.year);
  };

  const ids = new Map<string, number>();
  for (const { code, sections } of grades) {
    for (const { name, legacyId, termId } of sections) {
      const key = nameKey(name);
      const year = yearOf(termId);
      if (!key || !year) continue;
      if (legacyId != null && !ids.has(key)) ids.set(key, legacyId);
      add(code, {
        key,
        name: name!.trim(),
        legacyId: legacyId ?? undefined,
        year,
        fromGrades: true,
      });
    }
  }
  for (const { termId, schedules: courses } of schedules) {
    const year = yearOf(termId);
    if (!year) continue;
    for (const course of courses) {
      for (const { key, name } of taughtTimes(course)) {
        add(course.courseCode, { key, name, legacyId: ids.get(key), year, fromGrades: false });
      }
    }
  }
  return teachers;
}

const overlaps = (a: SourceTime, b: SourceTime) =>
  a.day === b.day && a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes;

/**
 * The guesses for each section without an instructor, the most recent teacher first. Someone
 * with another class at the time is left out. If some teach anything this term, only they
 * count, since the others may have left.
 */
export function guessTeachers(
  schedule: SourceSchedule,
  teachers: Teachers,
): Map<SourceSection, Guess[]> {
  const guesses = new Map<SourceSection, Guess[]>();
  const year = yearOf(schedule.termId);
  if (!year) return guesses;

  const busy = new Map<string, SourceTime[]>();
  for (const { time, key } of schedule.schedules.flatMap(taughtTimes)) {
    busy.set(key, [...(busy.get(key) ?? []), time]);
  }

  for (const { courseCode, components } of schedule.schedules) {
    const recent = [...(teachers.get(courseCode)?.values() ?? [])]
      .filter((teacher) => teacher.year >= year - YEARS_BACK && teacher.year <= year)
      .sort((a, b) => b.year - a.year || a.name.localeCompare(b.name));
    for (const section of Object.values(components).flat()) {
      if (section.times.some((time) => nameKey(time.instructor))) continue;
      const free = recent.filter(
        ({ key }) => !busy.get(key)?.some((own) => section.times.some((t) => overlaps(own, t))),
      );
      const here = free.filter(({ key }) => busy.has(key));
      const best = (here.length > 0 ? here : free).slice(0, MOST);
      if (best.length === 0) continue;
      guesses.set(
        section,
        best.map(({ name, legacyId }) => ({ name, legacyId })),
      );
    }
  }
  return guesses;
}
