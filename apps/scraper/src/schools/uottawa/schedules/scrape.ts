import pLimit from "p-limit";
import type { CourseSchedule, SchedulesData } from "../../../schedules/types.ts";
import { getErrorMessage } from "../../../shared/errors.ts";
import { readJson, readJsonIfPresent, writeJson } from "../../../shared/json.ts";
import type { Options } from "../../../shared/options.ts";
import { dataPath } from "../../../shared/paths.ts";
import type { Term } from "../../../shared/types.ts";
import { addGrades } from "./grades.ts";
import type { GradedCourse } from "./grades.ts";
import { parseCourseCode } from "./parse.ts";
import type { ParsedCourseCode } from "./parse.ts";
import { openSession, searchCourse, searchSubject } from "./search.ts";
import type { Session } from "./search.ts";

/** Sessions at the same time. */
const SESSIONS = 50;

/** The courses of the catalogue in which the term falls: Winter 2027 is in that of 2026. */
async function catalogueCourses(term: Term, { subject, number }: Options) {
  const year = Number(term.name.match(/\d{4}/)?.[0]);
  if (!year) throw new Error(`Cannot extract year from term name: ${term.name}`);
  const start = /fall/i.test(term.name) ? year : year - 1;
  const { courses } = await readJson<{ courses: { code: string }[] }>(
    dataPath("uottawa", "catalogue", `catalogue.${start}.json`),
  );
  const byCode = new Map<string, ParsedCourseCode>();
  for (const { code } of courses) {
    const parsed = parseCourseCode(code);
    if (parsed && !byCode.has(parsed.code)) byCode.set(parsed.code, parsed);
  }
  return [...byCode.values()].filter(
    (course) =>
      (!subject || course.subject === subject) && (!number || course.catalogNbr === number),
  );
}

async function readTerm(sessions: Session[], term: Term, options: Options): Promise<SchedulesData> {
  const courses = await catalogueCourses(term, options);
  const bySubject = new Map<string, ParsedCourseCode[]>();
  for (const course of courses) {
    bySubject.set(course.subject, [...(bySubject.get(course.subject) ?? []), course]);
  }
  console.log(`${term.name} (${term.termId}): reading ${bySubject.size} subjects...`);

  const free = [...sessions];
  const limit = pLimit(sessions.length);
  const schedules: CourseSchedule[] = [];
  const read = async (subject: string, list: ParsedCourseCode[]) => {
    const session = free.pop()!;
    try {
      if (options.number) {
        for (const course of list) {
          schedules.push(...(await searchCourse(session, term.termId, course)));
        }
      } else {
        schedules.push(...(await searchSubject(session, term.termId, subject, list)));
      }
    } catch (error) {
      console.error(`${subject} (${term.termId}): ${getErrorMessage(error)}`);
    } finally {
      free.push(session);
    }
  };
  await Promise.all(
    [...bySubject.keys()].sort().map((subject) => limit(read, subject, bySubject.get(subject)!)),
  );

  schedules.sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  return {
    termId: term.termId,
    totalCourses: courses.length,
    totalWithSchedules: schedules.length,
    schedules,
  };
}

export async function scrapeSchedules(options: Options): Promise<void> {
  const { terms } = await readJson<{ terms: Term[] }>(dataPath("uottawa", "terms.json"));
  const chosen = terms.filter((term) => options.terms?.includes(term.termId) ?? true);
  if (chosen.length === 0) throw new Error(`terms.json has no ${options.terms?.join(", ")}`);

  const grades = await readJsonIfPresent<GradedCourse[]>(dataPath("uottawa", "grades.json"));
  if (!grades) console.warn("There is no grades.json, so the sections get no grades.");

  const sessions = await Promise.all(
    Array.from({ length: options.concurrency ?? SESSIONS }, () => openSession()),
  );
  for (const term of chosen) {
    const data = await readTerm(sessions, term, options);
    if (grades) addGrades(data, grades);
    await writeJson(dataPath("uottawa", "schedules", `schedules.${term.termId}.json`), data, "");
    console.log(`${term.name} (${term.termId}): ${data.totalWithSchedules} courses`);
  }
}
