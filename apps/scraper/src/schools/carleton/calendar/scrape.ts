import pLimit from "p-limit";
import type { ScrapedYear } from "../../../catalogue/years.ts";
import { getErrorMessage } from "../../../shared/errors.ts";
import {
  fetchPage,
  graduateSubjectsUrl,
  graduateSubjectUrl,
  parseProgramIndex,
  parseSubjectIndex,
  programsUrl,
  programUrl,
  subjectsUrl,
  subjectUrl,
} from "./client.ts";
import { parseSubjectCourses } from "./parseCourses.ts";
import { parseProgramPage } from "./parsePrograms.ts";

/** The calendar is static pages behind a CDN; a year is about 570 of them. */
const CONCURRENCY = 12;

/** Reads one year of the calendar, or the current one. Pages that fail are listed. */
export async function scrapeCalendar(options: {
  /** As in the site's addresses, such as "2014-2015". */
  year?: string;
  fetch?: (url: string) => Promise<string>;
}): Promise<ScrapedYear> {
  const { year, fetch = fetchPage } = options;
  const missing: string[] = [];
  const read = async <T>(url: string, parse: (html: string) => T): Promise<T[]> => {
    try {
      return [parse(await fetch(url))];
    } catch (error) {
      console.warn(getErrorMessage(error));
      missing.push(url);
      return [];
    }
  };
  /** Keeps the order of the list, whichever page arrives first. */
  const readAll = async <T>(names: string[], one: (name: string) => Promise<T[]>): Promise<T[]> => {
    const limit = pLimit(CONCURRENCY);
    return (await Promise.all(names.map((name) => limit(() => one(name))))).flat();
  };

  const subjects = await read(subjectsUrl(year), parseSubjectIndex);
  const courses = (
    await readAll(subjects.flat(), (subject) =>
      read(subjectUrl(subject, year), parseSubjectCourses),
    )
  ).flat();
  if (!year) {
    const graduate = await read(graduateSubjectsUrl, parseSubjectIndex);
    const found = await readAll(graduate.flat(), (subject) =>
      read(graduateSubjectUrl(subject), parseSubjectCourses),
    );
    const listed = new Set(courses.map((c) => c.code));
    courses.push(...found.flat().filter((c) => !listed.has(c.code)));
  }

  const programNames = await read(programsUrl(year), parseProgramIndex);
  const known = new Set(
    courses.flatMap((c) => [c.code, ...(c.aliases ?? [])]).map((code) => code.split(" ")[0]),
  );
  const pages = await readAll(programNames.flat(), (name) => {
    const url = programUrl(name, year);
    return read(url, (html) => parseProgramPage(html, url, known));
  });
  const programs = pages.flatMap((page) => page.programs);
  const unread = new Set(pages.flatMap((page) => page.unparsed)).size;
  console.log(`Calendar ${year ?? "now"}: ${unread} program rules kept only as text.`);

  courses.sort((a, b) => a.code.localeCompare(b.code));
  programs.sort((a, b) => a.slug.localeCompare(b.slug));
  return { catalogue: { courses, programs }, missing };
}
