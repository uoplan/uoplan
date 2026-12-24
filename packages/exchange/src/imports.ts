/** Timetables made elsewhere: uEnroll links, and the schedule page of uoZone. */

import { normalizeCode, parseCode } from "@uoplan/data";
import type { CourseCode, TermId } from "@uoplan/data/schema";
import { termId, termOfMonth } from "./terms.ts";

export interface ImportedTimetable {
  term?: TermId;
  /** `type` is absent when the source does not give it. */
  sections: { code: CourseCode; section: string; type?: string }[];
}

/**
 * Reads `https://uenroll.ca/?term=2265&data=…`, or only what follows `data=`.
 * That is JSON in base64: `{ "CSI2101": ["Z01", "Z00"] }`. Null when it is
 * neither, or has no courses.
 */
export function readUEnroll(input: string): ImportedTimetable | null {
  const text = input.trim();
  const term = /[?&]term=(\d+)/.exec(text)?.[1];
  const data = /[?&]data=([^&#]*)/.exec(text)?.[1] ?? text;
  let courses: unknown;
  try {
    courses = JSON.parse(atob(decodeURIComponent(data)));
  } catch {
    return null;
  }
  if (typeof courses !== "object" || courses === null) return null;

  const sections = Object.entries(courses).flatMap(([code, ids]: [string, unknown]) =>
    parseCode(code) && Array.isArray(ids)
      ? ids
          .filter((id) => typeof id === "string")
          .map((id) => ({ code: normalizeCode(code), section: id.trim().toUpperCase() }))
      : [],
  );
  return sections.length > 0 ? { ...(term && { term }), sections } : null;
}

const TYPES = new Map([
  ["clinic", "CLI"],
  ["discussion", "DGD"],
  ["discussion group", "DGD"],
  ["laboratory", "LAB"],
  ["lecture", "LEC"],
  ["practical", "PRA"],
  ["practicum", "PRA"],
  ["research", "REC"],
  ["seminar", "SEM"],
  ["test", "TST"],
  ["theory and laboratory", "TLB"],
  ["tutorial", "TUT"],
]);

/** A type may be written out ("Lecture") or already be a short name ("LEC"). */
function sectionType(text: string): string | undefined {
  return TYPES.get(text.toLowerCase()) ?? (/^[A-Z]{3}$/.test(text) ? text : undefined);
}

const words = (element: Element | undefined): string =>
  (element?.textContent ?? "").replaceAll(/\s+/g, " ").trim();

/**
 * Reads the saved page "My Class Schedule" (list view, in English). Only
 * courses the student is enrolled in count, not dropped or waitlisted ones.
 * Null when there are none. Needs a browser's `DOMParser`.
 *
 * Each course is a box with a heading, a table with its status, and a table of
 * classes with seven columns: number, section, type, time, room, professor, dates.
 */
export function readUoZone(html: string): ImportedTimetable | null {
  const page = new DOMParser().parseFromString(html, "text/html");
  const sections = new Map<string, ImportedTimetable["sections"][number]>();
  /** The month of the last class, counted from year 0. */
  let lastMonth = 0;

  for (const heading of page.querySelectorAll(".PAGROUPDIVIDER")) {
    const code = words(heading).split(" - ")[0];
    const tables = heading.closest("table.PSGROUPBOXWBO")?.querySelectorAll(".PSLEVEL3GRID");
    if (!parseCode(code) || !tables || tables.length < 2) continue;
    if (!/^enrolled/i.test(words(tables[0].querySelector("td") ?? undefined))) continue;

    const cells = Array.from(tables[1].querySelectorAll("td"), words);
    let section = "";
    let type: string | undefined;
    for (let row = 0; row + 6 < cells.length; row += 7) {
      // Further times of the same section leave its name and type empty.
      section = cells[row + 1].toUpperCase() || section;
      type = cells[row + 2] ? sectionType(cells[row + 2]) : type;
      if (!section) continue;
      const found = { code: normalizeCode(code), section, ...(type && { type }) };
      sections.set(Object.values(found).join(), found);
      const [, month, year] = /(\d{1,2})\/\d{1,2}\/(\d{4})$/.exec(cells[row + 6]) ?? [];
      if (year) lastMonth = Math.max(lastMonth, Number(year) * 12 + Number(month) - 1);
    }
  }
  if (sections.size === 0) return null;
  const term = termId(Math.floor(lastMonth / 12), termOfMonth((lastMonth % 12) + 1));
  return { ...(lastMonth > 0 && { term }), sections: [...sections.values()] };
}
