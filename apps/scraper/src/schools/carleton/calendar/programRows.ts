/** Reads the rows of a program's table, as they are printed. */

import type * as cheerio from "cheerio";
import { normalizeCourseCode, normalizeWhitespace } from "../../../shared/text.ts";

type Node = NonNullable<Parameters<cheerio.CheerioAPI>[0]>;

export interface RowCourse {
  code: string;
  credits?: number;
}

export interface Row {
  /** What a row says in words; empty for a row of courses. */
  prose: string;
  /** `A & B` are both needed, `A / B` is one course with two codes, so these are and-lists of or-lists. */
  courses: RowCourse[][];
  /** The course's title. */
  title?: string;
  /** From the column on the right. */
  credits?: number;
  /** "or COMP 1006", which belongs to the course above it. */
  isOr: boolean;
  /** "& PHYS 1002", which goes together with the course above it. */
  isAnd?: true;
  /** Printed as a heading, though many of these are ordinary rows. */
  isHeading: boolean;
  isIndented: boolean;
}

/** `ENVE 3100/4003` and `A & B`: a code without a subject has the one before it. */
function readCodes(text: string): RowCourse[][] {
  let subject = "";
  return text
    .replace(/^(?:or|&)\s+/i, "")
    .split("&")
    .map((part) => {
      const credits = part.match(/\[(\d+(?:\.\d+)?)\]/)?.[1];
      return part.split("/").flatMap((alternative) => {
        const match = alternative.trim().match(/^([A-Z]{3,4})?\s*(\d{4,5}[A-Z]?)\b/i);
        subject = match?.[1] ?? subject;
        if (!match || !subject) return [];
        const code = normalizeCourseCode(`${subject} ${match[2]}`);
        return [{ code, ...(credits && { credits: Number(credits) }) }];
      });
    })
    .filter((alternatives) => alternatives.length > 0);
}

/** "& PHYS 1002 [0.5]" and "or IPAF 2000 [0.5]" are courses printed as remarks. */
const COURSE_REMARK = /^(?:&|or)\s+[A-Z]{3,4}\s*\d{4}[A-Z]?\s+\[[\d.]+\](?!\s*(?:and|plus|&))/;

/** With the misprints "1 .0 credit", ".05 credit" and "[0.5] credit" put right. */
export const cleanText = (text: string) =>
  normalizeWhitespace(text)
    .replaceAll("\u200B", "")
    .replace(/(\d) \.(\d)/, "$1.$2")
    .replace(/(?<=^|\s)\.0?5(?= credits?\b)/, "0.5")
    .replace(/\[([\d.]+)\](?= credits?\b)/, "$1");

export function readRows($: cheerio.CheerioAPI, table: Node): Row[] {
  return $(table)
    .find("tr")
    .toArray()
    .flatMap((element): Row[] => {
      const $row = $(element);
      const cell = (selector: string) => cleanText($row.find(selector).first().text());
      const text = cleanText($row.text());
      if (!text || $row.hasClass("listsum") || /^total credits\b/i.test(text)) return [];

      const comment = cell(".courselistcomment");
      const isRemark = COURSE_REMARK.test(comment);
      const codes = isRemark ? comment : comment ? "" : cell("td.codecol");
      const courses = readCodes(codes);
      const credits = cell("td.hourscol").match(/\d+(?:\.\d+)?/)?.[0];
      const title = cell("td.codecol + td");
      return [
        {
          prose: courses.length > 0 ? "" : comment || text,
          courses,
          ...(title && { title }),
          ...(credits && { credits: Number(credits) }),
          isOr: /^or\s/i.test(codes),
          ...(codes.startsWith("&") && { isAnd: true as const }),
          isHeading: ($row.attr("class") ?? "").includes("areaheader"),
          isIndented: $row.find('[style*="margin-left"], .commentindent').length > 0,
        },
      ];
    });
}

/** "1.", "7.a.", "12 a.", "2c", "4-7.", but not "3.0 credits in" */
export const ITEM = /^(\d+)(?:-\d+)?\s*(?:[a-z]\s|[a-z]?\s*[.):](?!\d)|\.(?=\d+\.\d)|\.0\s(?=\d))/;

/** 12 in "12 a. 1.0 credit from:" */
export function itemNumber({ prose }: Row): number | undefined {
  const number = ITEM.exec(prose)?.[1];
  return number ? Number(number) : undefined;
}

/** What the table adds up to, by its last row. */
export function readTotal($: cheerio.CheerioAPI, table: Node): number | undefined {
  const total = $(table).find("tr.listsum td.hourscol").last().text();
  const credits = total.match(/\d+(?:\.\d+)?/)?.[0];
  return credits ? Number(credits) : undefined;
}
