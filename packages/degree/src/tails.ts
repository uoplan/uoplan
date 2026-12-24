/** Lists of courses that the uOttawa catalogue prints among or after the rows of a program. */

import type { Catalogue } from "./catalogue.ts";
import { headingCredits } from "./credits.ts";
import { matches } from "./filter.ts";
import type { List } from "./lists.ts";
import { allOf, isCourse, isSlot, LIST, slotsOf, sum } from "./parts.ts";
import type { Part, Slot } from "./parts.ts";

export const REFERS_TO_LIST = /\blists?\b|\blistes?\b|\bgroup\b|\bgroupe\b/i;

export const listOf = (part: Part): List => ({
  title: part.title.replace(/:$/, ""),
  courses: slotsOf(part).flatMap((slot) => slot.courses),
  filters: slotsOf(part).flatMap((slot) => slot.filters),
});

/** Lists of courses whose heading is lost are printed as the last rows of a section. */
export function splitTails(parts: Part[]): [kept: Part[], lists: Part[]] {
  const lists: Part[] = [];
  const kept = parts.map((part) => {
    if (part.kind !== "all") return part;
    const from = tailOf(part.title, part.parts);
    if (from === part.parts.length) return part;
    lists.push(allOf(part.parts.slice(from)));
    const rows = part.parts.slice(0, from);
    return { ...part, credits: sum(rows), parts: rows };
  });
  return [kept, lists];
}

/** Where the list at the end of a section starts. */
function tailOf(title: string, rows: Part[]): number {
  // A thesis ends a program.
  if (THESIS.test(title) && sum(rows.slice(1)) > MOST_WITH_THESIS) return 1;
  // Required courses are not among the optional ones.
  const from = rows.findLastIndex((row) => !isCourse(row)) + 1;
  return OPTIONAL.test(title) && from > 0 ? from : rows.length;
}

const OPTIONAL = /^(?:optional courses|cours (?:optionnel|d.option))/i;
const THESIS = /^(?:major )?(?:thesis|research (?:paper|project)|project)(?:$|:)/i;
const MOST_WITH_THESIS = 12;

/** Headings that are requirements, also at the end of a page. */
const NEEDED =
  /compulsory|required|obligatoire|\b(?:years?|terms?|level|thesis|paper|projects?|seminars?|field|placements?|internship|practicum|examinations?|literature review|compositions|research experience)\b/i;

/** Takes away the headings that only hold lists for other rows to refer to. */
export function dropLists(parts: Part[]): [kept: Part[], lists: Part[]] {
  const hasCredits = (part: Part) => part.kind === "all" && !!headingCredits(part.title);
  const isPlain = (part: Part) =>
    part.kind === "all" && slotsOf(part).every((s) => isCourse(s) || Number.isNaN(s.credits));
  const lastElective = parts.findLastIndex((part) => !isPlain(part));
  const asked = parts.flatMap(slotsOf).map((slot) => slot.title.toLowerCase());
  /** "3 units from the International Law group" or "from the list of computing electives" */
  const isNamed = (title: string) => {
    const name = title.toLowerCase().replace(/:$/, "");
    return (
      !!name && asked.some((t) => t.includes(`${name} group`) || t.includes(`list of ${name}`))
    );
  };
  const firstHeaded = parts.findIndex(hasCredits);
  /** Each pathway repeats the lists that it refers to. */
  const isAgain = (part: Part) =>
    !NEEDED.test(part.title) &&
    slotsOf(part).length > 3 &&
    parts.some((p) => p !== part && !!p.title && p.title === part.title);
  const isList = (part: Part, i: number): boolean => {
    if (part.kind !== "all" || part.credits === 0) return false;
    // "Courses in Feminist and Gender Studies", with two courses, leaves nothing to choose.
    if (part.parts.length < 3 && /^courses in\b/i.test(part.title)) return false;
    // "List A" can also be a requirement: "3 units from".
    if (LIST.test(part.title)) return !part.parts.some((child) => /^\d/.test(child.title));
    if (hasCredits(part)) return false;
    if (isPlain(part) && (isNamed(part.title) || isAgain(part))) return true;
    // After "Requirements (12.0 credits)", a heading without credits or numbered rows.
    if (firstHeaded >= 0) {
      return i > firstHeaded && !part.parts.some((child) => /^\d/.test(child.title));
    }
    return lastElective >= 0 && i > lastElective && !NEEDED.test(part.title);
  };
  return [parts.filter((p, i) => !isList(p, i)), parts.filter(isList)];
}

/** "9 units from the list of optional courses" takes the courses of that list. */
export function useLists(part: Part, lists: List[], catalogue: Catalogue): Part {
  if (part.kind === "note") return part;
  if (!isSlot(part)) {
    return { ...part, parts: part.parts.map((p) => useLists(p, lists, catalogue)) };
  }
  if (part.filters.length === 0 || !(REFERS_TO_LIST.test(part.title) || isTechnical(part))) {
    return part;
  }
  // "with the possibility of taking 12 units of ensemble courses from the list" is a limit.
  if (/\bpossibility of\b/i.test(part.title)) return part;
  const isAlso = / or from the lists?\b/i.test(part.title) && !part.filters[0].approval;
  const named = lists.filter((list) => names(part.title, list.title));
  const used = named.length > 0 ? named : lists;
  const courses = used
    .flatMap((list) => list.courses)
    .filter((code) => isAlso || part.filters.some((filter) => matches(filter, code, catalogue)));
  if (courses.length === 0) return part;
  // "in Indigenous Studies (EAS) or from the list of optional courses"
  const filters = isAlso
    ? part.filters.filter((f) => !f.approval)
    : named.flatMap((list) => list.filters);
  return { ...part, courses: [...new Set(courses)], filters };
}

/** "from List A or B" names "List A: Writing", and "the list of technical electives" that one. */
function names(row: string, list: string): boolean {
  // "Other technical electives" comes after lists that are technical electives too.
  if (!list || /^other\b/i.test(list)) return false;
  const text = row.toLowerCase();
  const letter = /^list ([a-z])\b/i.exec(list)?.[1].toLowerCase();
  if (letter) {
    const letters = [...text.matchAll(/\blists? ([a-z](?:(?:,| or| and)+ [a-z]\b)*)\b/g)];
    return letters.some(([, all]) => all.split(/[^a-z]+/).includes(letter));
  }
  const words =
    list
      .toLowerCase()
      .match(/\p{L}+/gu)
      ?.filter((word) => !USUAL.has(word)) ?? [];
  const asked = new Set(text.match(/\p{L}+/gu));
  if (words.length > 0 && words.every((word) => asked.has(word))) return true;
  // "Optional courses - Design" is one of "the list of optional courses", but "Block I" is not in
  // "Block II".
  return ` ${plain(row)} `.includes(` ${plain(list.split(" - ")[0])} `);
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .replaceAll(/[^\p{L}\d]+/gu, " ")
    .trim();

/** Words that do not tell one list from another. */
const USUAL = new Set(
  "a and approved course courses elective electives for in list of option optional or other the".split(
    " ",
  ),
);

const isTechnical = (slot: Slot) => /technical elective/i.test(slot.title);
