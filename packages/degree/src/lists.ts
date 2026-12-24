/** Lists of courses that a page prints apart, and the rows that name them. */

import type { CourseCode } from "@uoplan/data/schema";
import type { Catalogue } from "./catalogue.ts";
import { levelOf } from "./catalogue.ts";
import type { CourseFilter } from "./filter.ts";
import { find } from "./words.ts";
import type { Found } from "./words.ts";

export interface List {
  title: string;
  courses: CourseCode[];
  filters: CourseFilter[];
  /** A heading inside a list: "Modern History", which rows call the "Modern History category". */
  isPart?: boolean;
}

/** Words that are in the name of a list or not, whichever way a row puts it. */
const COMMON = /\b(?:approved|courses?|electives?|categor(?:y|ies)|and|or|the|of|in)\b/gi;
const CALLED = /\b(?:approved|electives?|categor(?:y|ies)|lists?)\b/i;

/** "in Canadian Politics" can name a list, but "in the Faculty of Science" does not. */
const NEEDS_WORD = /^approved\b|\bfaculty\b|\boutside\b/i;

const wordsOf = (title: string) =>
  title
    .replaceAll(/\([^)]*\)/g, " ")
    .replaceAll(COMMON, " ")
    .match(/[\p{L}\d][\p{L}\d'’-]*/gu) ?? [];

/** Any text with these words next to each other, with "approved" and "electives" around them. */
function patternOf(words: string[]): RegExp {
  const between = String.raw`[\s,&/-]+(?:(?:and|or|the|of|in|courses?)[\s,]+)*`;
  // "Contexts and Methods" is also printed "Context and Methods".
  const escaped = words.map((word) => word.replace(/s?$/, "s?").replaceAll(/['’]/g, "['’]"));
  return new RegExp(
    String.raw`(?:\bapproved[ -]+(?:courses (?:in )?)?)?\b${escaped.join(between)}\b` +
      String.raw`(?:[ -]+(?:approved|electives?|courses?|categor(?:y|ies)))*`,
    "gi",
  );
}

/** The lists that a row names, the longest names first. */
export function findLists(text: string, lists: List[], catalogue: Catalogue): Found<List>[] {
  const found: Found<List>[] = [];
  const add = (list: List, pattern: RegExp, needsWord: boolean) => {
    const isAsked = (at: number, name: string) =>
      !needsWord || CALLED.test(name) || /\blists? of (?:approved )?$/i.test(text.slice(0, at));
    for (const match of find(text, pattern, ([name]) => name)) {
      const isFree = found.every((f) => match.end <= f.start || match.start >= f.end);
      if (isFree && isAsked(match.start, match.value)) found.push({ ...match, value: list });
    }
  };
  const named = lists
    .map((list) => ({ list, words: wordsOf(list.title) }))
    .filter(({ words }) => words.length > 0)
    .toSorted((a, b) => b.words.length - a.words.length);
  for (const { list, words } of named) {
    const subjects = catalogue.named(words.length === 1 ? words[0] : bareName(list.title));
    add(
      list,
      patternOf(words),
      words.length === 1 || !!list.isPart || subjects.length > 0 || NEEDS_WORD.test(list.title),
    );
    // "Approved INDG electives", "WGST-approved Electives"
    for (const code of list.isPart ? [] : subjects) add(list, patternOf([code]), true);
  }
  // "ARCY or approved electives" on a page with one such list
  const electives = lists.filter((l) => !l.isPart && /elective/i.test(l.title));
  const approved = electives.filter((list) => /^approved\b/i.test(list.title));
  const [only, ...others] = approved.length > 0 ? approved : electives;
  if (only && others.length === 0) add(only, /\bapproved electives\b/gi, false);
  return found;
}

/** "Approved Indigenous Studies Electives" → "Indigenous Studies" */
const bareName = (title: string) =>
  title
    .replaceAll(/\([^)]*\)|\b(?:approved|courses in|courses|electives)\b/gi, "")
    .replaceAll(/\s+/g, " ")
    .trim();

const inLevels = (levels: number[] | undefined, own: number[] | undefined) =>
  own && levels ? own.filter((level) => levels.includes(level)) : (own ?? levels);

/** What is left of a choice when only courses at these levels count. */
export function atLevels<T extends { courses: CourseCode[]; filters: CourseFilter[] }>(
  choice: T,
  levels: number[] | undefined,
): T {
  if (!levels) return choice;
  const filters = choice.filters.flatMap((filter): CourseFilter[] => {
    const subjects = filter.subjects
      ?.map((s) => ({ ...s, ...(s.levels && { levels: inLevels(levels, s.levels)! }) }))
      .filter((s) => !s.levels || s.levels.length > 0);
    const isInSubjects = !!subjects?.every((s) => s.levels);
    const own = isInSubjects ? filter.levels : inLevels(levels, filter.levels);
    if (subjects?.length === 0 || own?.length === 0) return [];
    return [{ ...filter, ...(subjects && { subjects }), ...(own && { levels: own }) }];
  });
  const courses = choice.courses.filter((code) => levels.includes(levelOf(code)));
  return { ...choice, courses, filters };
}
