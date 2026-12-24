/**
 * Share codes: a timetable in a short text that is safe in a URL.
 *
 *     1u2271.CSI2110aA00bA01.MAT1341aB00_V2ludGVy
 *
 * is version 1, uOttawa, term 2271, two courses and a title. In a course, a
 * lowercase letter gives the type of the section after it (a: lecture, b: lab).
 * Nothing else is lowercase, so no other separators are needed. The title is
 * UTF-8 in base64url.
 */

import { normalizeCode, parseCode } from "@uoplan/data";
import type { CourseCode, SchoolId, TermId } from "@uoplan/data/schema";
import { fromBase64Url, toBase64Url } from "./base64url.ts";

/** Section id by type, by course: `{ "CSI 2110": { LEC: "A00" } }`. */
export type Timetable = Record<CourseCode, Record<string, string>>;

export interface SharedTimetable {
  school: SchoolId;
  term: TermId;
  timetable: Timetable;
  title?: string;
}

const SCHOOLS: Record<string, SchoolId> = { u: "uottawa", c: "carleton" };

/**
 * Types with a letter of their own, from "a". Links in the wild depend on the
 * order: only add at the end, up to "y". Other types are written "zTYPEz".
 */
const TYPES =
  "LEC LAB DGD TUT SEM REC STG TLB PRA TST PA O IS DG DS P RE MT RP PT C W HE FP FC".split(" ");

const letterOf = (type: string): string => {
  const at = TYPES.indexOf(type);
  return at < 0 ? `z${type}z` : String.fromCharCode(97 + at);
};
const typeOf = (letter: string): string =>
  letter.startsWith("z") ? letter.slice(1, -1) : TYPES[letter.charCodeAt(0) - 97];

export function encodeShare({ school, term, timetable, title }: SharedTimetable): string {
  const schoolLetter = Object.keys(SCHOOLS).find((letter) => SCHOOLS[letter] === school);
  const courses = Object.entries(timetable).map(([code, sections]) => {
    const parts = Object.entries(sections).map(([type, id]) => letterOf(type) + id);
    return `.${code.replace(" ", "")}${parts.join("")}`;
  });
  const end = title ? `_${toBase64Url(new TextEncoder().encode(title))}` : "";
  return `1${schoolLetter}${term}${courses.join("")}${end}`;
}

const SECTION = /(z[A-Z0-9]+z|[a-y])([A-Z0-9-]+)/g;
const COURSE = new RegExp(`^([A-Z0-9]+)((?:${SECTION.source})*)$`);
const SHARE = /^1([a-z])(\d+)((?:\.[^._]+)*)(?:_([\w-]+))?$/;

/** Null when the text is not a share code, or one from a newer version. */
export function decodeShare(text: string): SharedTimetable | null {
  const [, letter, term, courses, title] = SHARE.exec(text.trim()) ?? [];
  const school = Object.hasOwn(SCHOOLS, letter ?? "") && SCHOOLS[letter];
  if (!school) return null;

  const timetable: Timetable = {};
  for (const course of courses.split(".").slice(1)) {
    const [, code, sections] = COURSE.exec(course) ?? [];
    if (!code || !parseCode(code)) return null;
    timetable[normalizeCode(code)] = Object.fromEntries(
      Array.from(sections.matchAll(SECTION), ([, type, id]) => [typeOf(type), id]),
    );
  }
  if (!title) return { school, term, timetable };
  try {
    const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    return { school, term, timetable, title: utf8.decode(fromBase64Url(title)) };
  } catch {
    return null;
  }
}
