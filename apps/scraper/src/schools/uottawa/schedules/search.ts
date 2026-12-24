import fs from "node:fs/promises";
import * as cheerio from "cheerio";
import { got } from "got";
import type { Got } from "got";
import type { CourseSchedule } from "../../../schedules/types.ts";
import { keepPage, pageFile, useCache } from "../../../shared/cache.ts";
import { sleep } from "../../../shared/sleep.ts";
import { normalizeWhitespace } from "../../../shared/text.ts";
import { CLASS_SEARCH_URL, openClassSearch } from "../peoplesoft.ts";
import { mergeSchedules } from "./merge.ts";
import { parseSearchResultsHtml } from "./parse.ts";
import type { ParsedCourseCode } from "./parse.ts";
import { searchBody } from "./searchForm.ts";
import type { PageState, Search, YearOfStudy } from "./searchForm.ts";

/** A session makes one search at a time. */
export interface Session extends PageState {
  client: Got;
}

const ATTEMPTS = 10;
const WAIT = 500;

export async function openSession(): Promise<Session> {
  if (useCache) return { client: got, icsid: "", language: "", stateNumber: "" };
  return openClassSearch("a session", (html, client) => {
    const $ = cheerio.load(html);
    const icsid = $("#ICSID").attr("value");
    if (!icsid) return null;
    return {
      client,
      icsid,
      language: ($("#\\#ICDataLang").val() as string | undefined) || "ENG",
      stateNumber: $("#ICStateNum").attr("value") || "1",
    };
  });
}

function updateState(session: Session, html: string): void {
  const $ = cheerio.load(html);
  // Pages other than the search have neither, and then the last ones stay.
  session.icsid = $("#ICSID").attr("value") || session.icsid;
  session.stateNumber = $("#ICStateNum").attr("value") || session.stateNumber;
}

type Outcome = "results" | "empty" | "too many" | "login" | "unclear";

function outcomeOf(html: string): Outcome {
  const lower = html.toLowerCase();
  if (
    lower.includes("sign in to peoplesoft") ||
    lower.includes("you must have cookies enabled") ||
    (/<meta[^>]+http-equiv=['"]refresh['"]/i.test(html) && html.includes("CAMPUS_URL="))
  ) {
    return "login";
  }
  const message = normalizeWhitespace(
    cheerio.load(html)("span.PSERRORTEXT, div.PSERRORTEXT, span.SSSMSGALERTTEXT").text(),
  ).toLowerCase();
  if (message.includes("maximum limit") || message.includes("exceed")) return "too many";
  if (message.includes("no classes") || message.includes("no results")) return "empty";
  return html.includes("SSR_CLSRSLT_WRK_GROUPBOX2$") ? "results" : "unclear";
}

/** Undefined when there are more than the 300 sections the site is willing to show. */
async function runSearch(session: Session, search: Search): Promise<CourseSchedule[] | undefined> {
  const { subject, number, year, online, termId } = search;
  const part = number ? `c${number}` : year ? `y${year}` : "all";
  const label = `${subject}-${part}-${termId}-${online ? "virtual" : "nonvirtual"}`;
  const file = pageFile("course-search-html", label);

  if (useCache) {
    const html = await fs.readFile(file, "utf8").catch(() => {
      console.error(`--use-cache, but ${file} was not kept.`);
      return "";
    });
    return outcomeOf(html) === "too many" ? undefined : parseSearchResultsHtml(html, online);
  }

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    // The form only works from a page that was just opened.
    updateState(session, (await session.client.get(CLASS_SEARCH_URL)).body);
    const { body: html } = await session.client.post(CLASS_SEARCH_URL, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: searchBody(session, search),
    });
    updateState(session, html);
    await keepPage(file, html);

    const outcome = outcomeOf(html);
    if (outcome === "too many") return undefined;
    if (outcome === "empty") return [];
    if (outcome === "results") return parseSearchResultsHtml(html, online);
    if (outcome === "login") {
      console.error(`${label}: the site asked to log in (${attempt} of ${ATTEMPTS}).`);
      if (attempt === ATTEMPTS) return [];
      Object.assign(session, await openSession());
    }
    if (attempt < ATTEMPTS) await sleep(WAIT);
  }

  // Leaving a subject out would look as if it had no courses, so stop everything.
  console.error(`${label}: no answer after ${ATTEMPTS} attempts.`);
  process.exit(1);
}

const YEARS: YearOfStudy[] = [1, 2, 3, 4, "grad"];

/** A subject with too many sections is searched by year of study, then course by course. */
async function searchSubjectOnce(
  session: Session,
  search: Search,
  courses: ParsedCourseCode[],
): Promise<CourseSchedule[]> {
  const all = await runSearch(session, search);
  if (all) return all;

  const found: CourseSchedule[][] = [];
  let tooMany = false;
  for (const year of YEARS) {
    const part = await runSearch(session, { ...search, year });
    if (part) found.push(part);
    else tooMany = true;
  }
  if (tooMany) {
    console.error(`${search.subject}: too many sections in one year, so searching each course.`);
    for (const { catalogNbr } of courses) {
      found.push((await runSearch(session, { ...search, number: catalogNbr })) ?? []);
    }
  }
  return mergeSchedules(found);
}

/** The site does not say which sections are online, so there is a second search for those. */
export async function searchSubject(
  session: Session,
  termId: string,
  subject: string,
  courses: ParsedCourseCode[],
): Promise<CourseSchedule[]> {
  const everything = await searchSubjectOnce(session, { termId, subject, online: false }, courses);
  const online = await searchSubjectOnce(session, { termId, subject, online: true }, courses);
  return mergeSchedules([everything, online]);
}

export async function searchCourse(
  session: Session,
  termId: string,
  { subject, catalogNbr: number }: ParsedCourseCode,
): Promise<CourseSchedule[]> {
  const everything = await runSearch(session, { termId, subject, number, online: false });
  const online = await runSearch(session, { termId, subject, number, online: true });
  return mergeSchedules([everything ?? [], online ?? []]);
}
