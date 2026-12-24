import * as cheerio from "cheerio";
import { getErrorMessage } from "../../../shared/errors.ts";
import { sleep } from "../../../shared/sleep.ts";

const ROOT = "https://calendar.carleton.ca";
const USER_AGENT =
  "uoplan-catalogue-scraper/1.0 (Carleton CourseLeaf; contact: https://uoplan.party)";

/** Pages of past years have the same path in a folder per year. */
const page = (path: string, year?: string) =>
  `${ROOT}${year ? `/calendars/${year}` : ""}/undergrad/${path}`;

/** Graduate courses are only read for the current year: programs need just the others. */
export const graduateSubjectsUrl = `${ROOT}/grad/courses/`;
export const graduateSubjectUrl = (subject: string) => `${graduateSubjectsUrl}${subject}/`;

export const subjectsUrl = (year?: string) => page("courses/", year);
export const subjectUrl = (subject: string, year?: string) => page(`courses/${subject}/`, year);
export const programsUrl = (year?: string) => page("undergradprograms/", year);
export const programUrl = (name: string, year?: string) => page(`undergradprograms/${name}/`, year);

/**
 * The subject codes in the list of courses. Most are plain text: "Computer Science
 * ( COMP )", or "Architecture ( ARCS, ARCC, ARCN )" for several on one page.
 */
export function parseSubjectIndex(html: string): string[] {
  const $ = cheerio.load(html);
  const subjects = new Set<string>();

  $('a[href*="/undergrad/courses/"]').each((_, link) => {
    const match = $(link)
      .attr("href")
      ?.match(/\/undergrad\/courses\/([A-Za-z]{2,5})\//);
    if (match) subjects.add(match[1].toUpperCase());
  });

  const main = $("#textcontainer");
  const text = main.length > 0 ? main.text() : $.root().text();
  for (const group of text.matchAll(/\(\s*([A-Z]{2,5}(?:\s*,\s*[A-Z]{2,5})*)\s*\)/g)) {
    for (const code of group[1].split(",")) subjects.add(code.trim());
  }

  subjects.delete("PDF");
  return [...subjects].sort();
}

/** The names of the program pages, without the printable PDF of them all. */
export function parseProgramIndex(html: string): string[] {
  const $ = cheerio.load(html);
  const names = new Set<string>();
  $('a[href*="/undergrad/undergradprograms/"]').each((_, link) => {
    const match = $(link)
      .attr("href")
      ?.match(/\/undergrad\/undergradprograms\/([^/#?]+)\/?/);
    if (match && !/\.pdf$/i.test(match[1])) names.add(match[1]);
  });
  return [...names].sort();
}

/** Loads a page, trying again after 0.5 and 1 second. */
export async function fetchPage(url: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetchImpl(url, { headers: { "User-Agent": USER_AGENT } });
      if (response.ok) return await response.text();
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    } catch (error) {
      if (attempt === 2) throw new Error(`Failed to fetch ${url}: ${getErrorMessage(error)}`);
      await sleep(500 * 2 ** attempt);
    }
  }
}
