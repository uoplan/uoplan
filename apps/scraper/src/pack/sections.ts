/** One term's timetable: sections with week masks and lecture groups. */

import type { Meeting, Section, SectionCourse, Term } from "@uoplan/data/schema";
import { courseCode, splitCode } from "./codes.ts";
import type { SourceSchedule, SourceSection, SourceTime } from "./source.ts";
import { termWeeks, weekMask } from "./weeks.ts";
import type { Weeks } from "./weeks.ts";

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export interface SectionPeople {
  professors: (course: string, section: SourceSection) => number[];
  likely: (course: string, section: SourceSection) => number[];
  rating: (refs: number[]) => number | undefined;
  grade: (course: string, refs: number[]) => number | undefined;
}

export function scheduleWeeks(schedule: SourceSchedule, regular?: [string, string]): Weeks {
  const ranges = schedule.schedules.flatMap((c) =>
    Object.values(c.components).flatMap((sections) =>
      sections.flatMap((s) =>
        s.times.flatMap((t): [string, string][] => {
          const [from, to] = t.meetingDates ?? [];
          return from && to ? [[from, to]] : [];
        }),
      ),
    ),
  );
  return termWeeks(ranges, regular);
}

/** Classes at the same time in different weeks become one meeting. */
export function meetings(times: SourceTime[], term: Weeks): Meeting[] {
  const merged = new Map<string, Meeting>();
  for (const t of times) {
    const day = DAYS.indexOf(t.day);
    if (day < 0 || !(t.startMinutes < t.endMinutes)) continue;
    const [from = term.starts, to = from] = t.meetingDates ?? [term.starts, term.ends];
    const weeks = weekMask(term, day, from, to);
    if (weeks === 0) continue;
    const key = [day, t.startMinutes, t.endMinutes, t.virtual === true].join();
    const same = merged.get(key);
    if (same) same[3] = (same[3] | weeks) >>> 0;
    else {
      const meeting: Meeting = [day, t.startMinutes, t.endMinutes, weeks];
      if (t.virtual) meeting.push(1);
      merged.set(key, meeting);
    }
  }
  return [...merged.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}

function status(raw: string | null | undefined): Section["status"] {
  const text = raw?.toLowerCase() ?? "open";
  if (text.startsWith("registration closed")) return "closed";
  if (text.startsWith("full") || text === "closed" || text === "waitlist full") return "full";
  if (text.startsWith("wait")) return "waitlist";
  return undefined;
}

/**
 * Which lecture each lab or tutorial goes with. "B02" goes with lecture "B00";
 * where the school lists the links itself, those win. A section that matches no
 * lecture goes with any.
 */
export function lectureGroups(sections: SourceSection[]): Map<SourceSection, number[]> {
  const none = new Map<SourceSection, number[]>();
  if (new Set(sections.map((s) => s.component)).size < 2) return none;
  const isLecture = (s: SourceSection) => /^[A-Z]+0*$/.test(s.sectionCode);
  const letters = (s: SourceSection) => /^[A-Z]*/.exec(s.sectionCode)![0];
  const main = sections.find(isLecture)?.component;
  const lectures = sections.filter((s) => s.component === main && isLecture(s));
  if (lectures.length < 2) return none;

  const groups = new Map<SourceSection, number[]>();
  for (const [i, lecture] of lectures.entries()) {
    groups.set(lecture, [...(groups.get(lecture) ?? []), i + 1]);
    const linked = new Set(lecture.links?.flat());
    for (const s of sections) {
      if (s.component === main) continue;
      const goes =
        linked.has(s.sectionCode) ||
        s.links?.some((alternatives) => alternatives.includes(lecture.sectionCode)) ||
        (!s.links?.length && linked.size === 0 && letters(s) === letters(lecture));
      if (goes) groups.set(s, [...(groups.get(s) ?? []), i + 1]);
    }
  }
  return groups;
}

export function packSections(
  schedule: SourceSchedule,
  term: Weeks,
  people: SectionPeople,
): Map<string, SectionCourse[]> {
  const bySubject = new Map<string, SectionCourse[]>();
  for (const course of schedule.schedules) {
    const code = courseCode(course.courseCode);
    const all = Object.values(course.components).flat();
    const groups = lectureGroups(all);
    const seen = new Set<string>();
    const sections = all.map((s): Section => {
      let id = s.sectionCode;
      for (let n = 2; seen.has(`${s.component} ${id}`); n++) id = `${s.sectionCode}-${n}`;
      seen.add(`${s.component} ${id}`);
      const professors = people.professors(code, s);
      const likely = professors.length === 0 ? people.likely(code, s) : [];
      const times = meetings(s.times, term);
      return withoutEmpty({
        id,
        type: s.component,
        groups: groups.get(s),
        status: status(s.status),
        meetings: times,
        professors,
        likely,
        rating: people.rating(professors),
        grade: people.grade(code, professors),
        topic: s.topic,
        online: times.length === 0 && s.online ? true : undefined,
        crn: s.crn,
      });
    });
    if (sections.length === 0) continue;
    const [subject] = splitCode(code);
    const list = bySubject.get(subject) ?? [];
    list.push({ code, sections });
    bySubject.set(subject, list);
  }
  for (const list of bySubject.values()) list.sort((a, b) => (a.code < b.code ? -1 : 1));
  return bySubject;
}

function withoutEmpty(section: Section): Section {
  const keep = Object.entries(section).filter(
    ([key, v]) => key === "meetings" || (v !== undefined && !(Array.isArray(v) && v.length === 0)),
  );
  return Object.fromEntries(keep) as unknown as Section;
}

export type TermCalendar = Omit<Term, "files">;
