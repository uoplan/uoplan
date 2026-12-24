import * as cheerio from "cheerio";
import type { DayOfWeekCode } from "@uoplan/domain/dataTypes";
import { normalizeCourseCode } from "@uoplan/domain/utils/courseUtils";
import {
  normalizeSpaces,
  parseCredits,
  parseDateRange,
  parseDayList,
  parseTimeRange,
} from "./utils.ts";

export interface CarletonSection {
  crn: string;
  courseCode: string;
  subject: string;
  catalogNumber: string;
  section: string;
  title: string;
  credits: number;
  scheduleType: string;
  status: string;
  instructor: string | null;
  meetings: Array<{
    days: DayOfWeekCode[];
    startMinutes: number | null;
    endMinutes: number | null;
    startDate: string | null;
    endDate: string | null;
  }>;
  /** Sections to take with this one: one from each group. See `ComponentSection.links`. */
  links: string[][];
  sectionInformation: string | null;
  online: boolean;
  detailUrl: string | null;
}

type CourseParts = { courseCode: string; subject: string; catalogNumber: string };

function parseCourseParts(raw: string): CourseParts | null {
  const normalized = normalizeCourseCode(raw);
  const match = normalized.match(/^([A-Z]{3,4})\s+(\d{4,5}[A-Z]?)$/);
  if (!match) return null;
  return { courseCode: normalized, subject: match[1]!, catalogNumber: match[2]! };
}

function parseMeetingDetail(text: string): CarletonSection["meetings"][number] | null {
  const normalized = normalizeSpaces(text);
  const match = normalized.match(/Meeting Date:\s*(.*?)\s*Days:\s*(.*?)\s*Time:\s*(.*)$/i);
  if (!match) return null;
  const { startDate, endDate } = parseDateRange(match[1]!);
  const { startMinutes, endMinutes } = parseTimeRange(match[3]!);
  return {
    days: parseDayList(match[2]!),
    startMinutes,
    endMinutes,
    startDate,
    endDate,
  };
}

/**
 * The information text usually opens with "Section Type - ONLINE …", "Section Type -
 * IN-PERSON …" or "Section Type - Mix of In-person and Online". Only the first is online;
 * the rest of the text can mention "online" for other reasons.
 */
function isOnline(sectionInformation: string): boolean {
  return /(?:^|section type[\s:-]*)online\b/i.test(sectionInformation);
}

/** "CHEM 1001 A1 or A2 and CHEM 1001 ATU" → [["A1", "A2"], ["ATU"]] for a CHEM 1001 section. */
export function parseAlsoRegisterIn(text: string, ownCourse: string): string[][] {
  let course = ownCourse;
  return normalizeSpaces(text)
    .split(/\s+and\s+/i)
    .map((group) =>
      group
        .split(/\s+or\s+/i)
        .map((entry) => {
          const full = entry.match(/^([A-Z]{3,4}\s*\d{4,5}[A-Z]?)\s+(\S+)$/i);
          if (full) course = normalizeCourseCode(full[1]!);
          const section = (full ? full[2]! : entry).toUpperCase();
          return course === ownCourse ? section : `${course} ${section}`;
        })
        .filter(Boolean),
    )
    .filter((group) => group.length > 0);
}

/**
 * A section is one row of details followed by rows of meetings, links and information, then
 * an empty row. Rows are parsed one at a time because some information texts have an
 * unclosed `<a href='`, which would otherwise swallow the sections after it.
 */
export function parseCourseSearch(html: string): CarletonSection[] {
  const sections: CarletonSection[] = [];
  let current: CarletonSection | null = null;

  for (const rowHtml of html.split(/(?=<tr\b)/i).slice(1)) {
    const $ = cheerio.load(rowHtml, null, false);
    const cells = $("td");
    const cell = (i: number) => normalizeSpaces(cells.eq(i).text());

    const label = cell(1).match(/^(Meeting Date|Also Register in|Section Information):/i)?.[1];
    if (!label) {
      if (cells.length === 2) continue;
      const crn = cell(2);
      const course = /^\d{5}$/.test(crn) ? parseCourseParts(cell(3)) : null;
      current = course && {
        crn,
        ...course,
        section: cell(4),
        title: cell(5),
        credits: parseCredits(cell(6)),
        scheduleType: cell(7),
        status: cell(1),
        instructor: cell(10) || null,
        meetings: [],
        links: [],
        sectionInformation: null,
        online: false,
        detailUrl: cells.eq(2).find("a").attr("href")?.trim() ?? null,
      };
      if (current) sections.push(current);
      continue;
    }
    if (!current) continue;

    const text = cell(1)
      .slice(label.length + 1)
      .trim();
    if (/^meeting/i.test(label)) {
      const meeting = parseMeetingDetail(cell(1));
      if (meeting) current.meetings.push(meeting);
    } else if (/^also/i.test(label)) {
      current.links = parseAlsoRegisterIn(text, current.courseCode);
    } else {
      current.sectionInformation = text || null;
      current.online = isOnline(text);
    }
  }

  return sections;
}
