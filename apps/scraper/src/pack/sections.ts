/** One term's timetable: sections with week masks and lecture groups. */

import type { Meeting, Section, SectionCourse, Term } from "@uoplan/data/schema";
import { courseCode, splitCode } from "./codes.ts";
import type { SourceSchedule, SourceSection, SourceTime } from "./source.ts";
import { everySecond, termWeeks, weekMask } from "./weeks.ts";
import type { Weeks } from "./weeks.ts";

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export interface SectionPeople {
  professors: (course: string, section: SourceSection) => number[];
  likely: (section: SourceSection) => number[];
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

/**
 * Carleton gives a class of every second week the dates of the whole term. Its number ends
 * in O or E, for odd and even weeks, or a note says so; its first day is a real one.
 */
const isEverySecond = ({ crn, sectionCode, note = "" }: SourceSection): boolean =>
  crn !== undefined &&
  (/\d[OE]$/.test(sectionCode) || /\balternate weeks|\bevery (second|other) week/i.test(note));

/** What the site says elsewhere, or what helps nobody. */
const KNOWN = [
  /section type\s*-[^.(]*(\([^)]*\))?\.?/gi,
  /\(campus presence[^)]*\)\.?/gi,
  /\bprecludes additional credit for [^.]*(\.|$)/gi,
  /^[\s,.]*in-person section\.?/i,
  /\bupdated \w+ \d+,? \d{4}\.?/gi,
  /\bunscheduled\b[/.]?/gi,
];

export function ownNote(note = ""): string | undefined {
  const own = KNOWN.reduce((left, known) => left.replace(known, " "), note)
    .replaceAll(/\s+/g, " ")
    .replace(/^[\s,.]+/, "");
  return /\p{L}/u.test(own) ? own.trim() : undefined;
}

/** The dates of a section that has no times to show them with. */
function ownDates(s: SourceSection, term: Weeks): [string, string] | undefined {
  const days = s.times.flatMap((t) => t.meetingDates ?? []).toSorted();
  const [from, to] = s.dates ?? [days[0], days.at(-1)];
  if (!from || !to || (from === term.starts && to === term.ends)) return undefined;
  return [from, to];
}

/** uOttawa's "Closed" means full; Carleton's "closed" means registration has ended. */
const STATUS: Record<string, Section["status"]> = {
  Closed: "full",
  full: "full",
  waitlist: "waitlist",
  closed: "closed",
};

/**
 * Which lecture each lab or tutorial goes with. Sections of the same lecture share
 * a group number; a section without groups goes with any lecture.
 */
export function lectureGroups(sections: SourceSection[]): Map<SourceSection, number[]> {
  if (new Set(sections.map((s) => s.component)).size < 2) return new Map();
  // Schools that enrol by registration number say which sections go together.
  return sections.some((s) => s.crn) ? listedGroups(sections) : guessedGroups(sections);
}

function listedGroups(sections: SourceSection[]): Map<SourceSection, number[]> {
  const main = (sections.find((s) => s.links && isLecture(s)) ?? sections[0]).component;
  const groups = new Map<SourceSection, number[]>();
  let count = 0;
  for (const s of sections) {
    // Without links a section stands alone, whatever its type.
    if (s.component === main || !s.links) groups.set(s, [++count]);
  }
  for (const s of sections) {
    if (groups.has(s)) continue;
    const goesWith = [...groups].filter(
      ([lecture]) =>
        lecture.component === main &&
        (names(lecture).has(s.sectionCode) || names(s).has(lecture.sectionCode)),
    );
    if (goesWith.length > 0) groups.set(s, [...new Set(goesWith.flatMap(([, own]) => own))]);
  }
  return groups;
}

/** "B02" goes with lecture "B00". */
function guessedGroups(sections: SourceSection[]): Map<SourceSection, number[]> {
  const groups = new Map<SourceSection, number[]>();
  const main = sections.find(isLecture)?.component;
  const lectures = sections.filter((s) => s.component === main && isLecture(s));
  if (lectures.length < 2) return groups;
  let odd = 0;
  for (const s of sections) {
    const own = lectures.flatMap((lecture, i) => {
      const goes = s.component === main ? s === lecture : letters(s) === letters(lecture);
      return goes ? [i + 1] : [];
    });
    if (own.length > 0) groups.set(s, own);
    // Otherwise it could never be chosen: a lecture with an odd number stands alone, and the
    // lab of a lecture that is not there goes with any.
    else if (s.component === main) groups.set(s, [lectures.length + ++odd]);
    else
      groups.set(
        s,
        lectures.map((_, i) => i + 1),
      );
  }
  return groups;
}

/** "A00", "B" or, for the placements of education, "P100" */
const isLecture = (s: SourceSection) => /^[A-Z]+(0*|\d00)$/.test(s.sectionCode);
const letters = (s: SourceSection) => /^[A-Z]*/.exec(s.sectionCode)![0];
const names = (s: SourceSection) => new Set(s.links?.flat());

export function packSections(
  schedule: SourceSchedule,
  term: Weeks,
  people: SectionPeople,
  breaks: Term["breaks"] = [],
): Map<string, SectionCourse[]> {
  const bySubject = new Map<string, SectionCourse[]>();
  for (const course of schedule.schedules) {
    const code = courseCode(course.courseCode);
    const listed = Object.values(course.components).flat();
    const groups = lectureGroups(listed);
    const seen = new Set<string>();
    const sections = listed.map((s): Section => {
      let id = s.sectionCode;
      for (let n = 2; seen.has(`${s.component} ${id}`); n++) id = `${s.sectionCode}-${n}`;
      seen.add(`${s.component} ${id}`);
      const professors = people.professors(code, s);
      const likely = professors.length === 0 ? people.likely(s) : [];
      const all = meetings(s.times, term);
      const times = isEverySecond(s)
        ? all.map(([day, start, end, weeks, ...rest]): Meeting => {
            return [day, start, end, everySecond(term, day, weeks, breaks), ...rest];
          })
        : all;
      return withoutEmpty({
        id,
        type: s.component,
        groups: groups.get(s),
        status: STATUS[s.status ?? ""],
        meetings: times,
        professors,
        likely,
        rating: people.rating(professors),
        grade: people.grade(code, professors),
        topic: s.topic,
        online: times.length === 0 && s.online ? true : undefined,
        dates: times.length === 0 ? ownDates(s, term) : undefined,
        note: ownNote(s.note),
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

/** Whether every type of class has a section online, so that nobody has to come to campus. */
export function isOnline(sections: Section[]): boolean {
  const open = sections.filter((s) => s.status !== "closed");
  const online = open.filter((s) =>
    s.meetings.length > 0 ? s.meetings.every(([, , , , isOn]) => isOn === 1) : s.online === true,
  );
  const types = new Set(online.map((s) => s.type));
  return online.length > 0 && sections.every((s) => types.has(s.type));
}
