import * as cheerio from "cheerio";
import type { DayCode } from "../../../shared/types.ts";
import { normalizeWhitespace } from "../../../shared/text.ts";
import { assignInstructors, realInstructors } from "../../../schedules/instructors.ts";
import { spanDates, withoutRepeats } from "../../../schedules/meetings.ts";
import type {
  ComponentSection,
  CourseSchedule,
  DateRange,
  MeetingTime,
} from "../../../schedules/types.ts";

export interface ParsedCourseCode {
  subject: string;
  catalogNbr: string;
  code: string;
}

export function parseCourseCode(code: string): ParsedCourseCode | null {
  const m = code.match(/^([A-Z]{3,4})\s+(\d{4,5}[A-Z]?)/);
  if (!m) return null;
  return { subject: m[1], catalogNbr: m[2], code: `${m[1]} ${m[2]}` };
}

function parseTime(time: string): number | null {
  const [hours, minutes] = time.split(":").map(Number);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

function parseMeetingDates(text: string | undefined): DateRange | null {
  const m = text?.match(/(\d{4}-\d{2}-\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})/);
  if (!m || Number.isNaN(Date.parse(m[1])) || Number.isNaN(Date.parse(m[2]))) return null;
  return [m[1], m[2]];
}

/** e.g. "Mo 13:00 - 14:20". A meeting without a day is "N/A 00:00 - 00:00". */
function parseDayTime(
  line: string,
): Pick<MeetingTime, "day" | "startMinutes" | "endMinutes"> | null {
  const m = line.match(/^(Mo|Tu|We|Th|Fr|Sa|Su) (\d{1,2}:\d{2}) - (\d{1,2}:\d{2})$/);
  if (!m) return null;
  const startMinutes = parseTime(m[2]);
  const endMinutes = parseTime(m[3]);
  if (startMinutes === null || endMinutes === null) return null;
  return { day: m[1] as DayCode, startMinutes, endMinutes };
}

/** Parse the HTML from one section's row up to the next one. */
function parseSection(html: string, virtual: boolean): ComponentSection | null {
  const $ = cheerio.load(html.replaceAll(/\s+/g, " "), null, false);
  const row = html.match(/trSSR_CLSRCH_MTG1\$(\d+)/)![1];
  const lines = (field: string): string[] => {
    const cell = $(`[id="${field}$${row}"]`).first();
    cell.find("br").replaceWith("\n");
    const text = cell.text().split("\n").map(normalizeWhitespace);
    return text.length === 1 && text[0] === "" ? [] : text;
  };

  // e.g. ["A00-LEC", "FullSess."]
  const name = lines("MTG_CLASSNAME");
  if (name.length === 0) return null;
  const [, sectionCode = null, component = null] = name[0].match(/^([A-Za-z0-9]+)-([A-Z]+)/) ?? [];

  // Line i of the days and line i of the dates belong to the same meeting.
  const days = lines("MTG_DAYTIME");
  const dates = lines("MTG_TOPIC").map(parseMeetingDates);
  const instructors = lines("MTG_INSTR");
  const teachers = assignInstructors(instructors, days.length);
  const times = days.flatMap((line, i): MeetingTime[] => {
    const time = parseDayTime(line);
    if (!time) return [];
    return [{ ...time, virtual, instructor: teachers[i], meetingDates: dates[i] ?? null }];
  });

  return {
    section: name.join(" "),
    sectionCode,
    component,
    session: null,
    times: withoutRepeats(times),
    status: $(`[id="win0divDERIVED_CLSRCH_SSR_STATUS_LONG$${row}"] img`).attr("alt") || null,
    online: virtual || undefined,
    instructors: realInstructors(instructors),
    topic:
      lines("DERIVED_CLSRCH_DESCRLONG")
        .join(" ")
        .replace(/^Topic:\s*/, "") || undefined,
    dates: times.length === 0 ? spanDates(dates) : undefined,
  };
}

/** Subject, number and title from e.g. "Collapse section ITI 1120 - Introduction (+1 combined)". */
function parseCourseHeader(html: string) {
  const heading = cheerio.load(html, null, false)('a[id^="SSR_CLSRSLT_WRK_GROUPBOX2$"]');
  const text = normalizeWhitespace(heading.attr("title") ?? "");
  const m = text.match(/([A-Z]{3,4}) (\d{4,5}[A-Z]?) - (.+?)(?: \(\+\d+ combined\))?$/);
  if (!m) {
    console.error(`Could not parse course heading "${text}". Skipping its sections.`);
    return null;
  }
  return { subject: m[1], catalogNumber: m[2], courseCode: `${m[1]} ${m[2]}`, title: m[3] };
}

const COURSE_START = /(?=<div\b[^<>]*\bid=['"]win0divSSR_CLSRSLT_WRK_GROUPBOX2\$\d)/i;
const SECTION_START = /(?=<tr\b[^<>]*\bid=['"]trSSR_CLSRCH_MTG1\$\d)/i;

/**
 * Parse a PeopleSoft class search response, which lists many courses. The page is cut
 * into courses and sections before parsing, so broken HTML in one can't swallow the next.
 * `virtual` says whether the search was limited to online classes; the page itself doesn't.
 */
export function parseSearchResultsHtml(html: string, virtual: boolean = false): CourseSchedule[] {
  const schedules: CourseSchedule[] = [];
  for (const courseHtml of html.split(COURSE_START).slice(1)) {
    const [header, ...rows] = courseHtml.split(SECTION_START);
    const course = parseCourseHeader(header);
    if (!course) continue;
    const components: Record<string, ComponentSection[]> = {};
    for (const row of rows) {
      const section = parseSection(row, virtual);
      if (section) (components[section.component ?? "UNKNOWN"] ??= []).push(section);
      else console.error(`Skipping a section of ${course.courseCode} without a name.`);
    }
    if (Object.keys(components).length === 0) continue;
    schedules.push({ ...course, timeZone: "America/Toronto", components });
  }
  return schedules;
}
