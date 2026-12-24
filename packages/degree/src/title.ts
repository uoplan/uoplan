/**
 * Reads what a catalogue row says in words.
 *
 * Many rows have no fields but their text ("BUSI at the 4000-level"), and some
 * have wrong ones: "12. The language requirement must be met" was scraped as
 * 12 credits, and "8.0 credits in electives not in LAWS" as LAWS.
 */

import type { CourseCode } from "@uoplan/data/schema";
import type { Catalogue } from "./catalogue.ts";
import type { CourseFilter } from "./filter.ts";
import { atLevels, findLists } from "./lists.ts";
import type { List } from "./lists.ts";
import {
  facultiesIn,
  findCourses,
  findLevels,
  findSubjects,
  subjectsNamed,
  without,
} from "./words.ts";

/** What can fill a row: any of the courses, or any that one of the filters lets through. */
export interface Choice {
  courses: CourseCode[];
  filters: CourseFilter[];
}

/** "with at least 1.0 credit at the 3000-level" */
export interface Minimum extends Choice {
  title: string;
  credits: number;
  /** Ends with "from:", so that the courses under the row are for this part of it. */
  isList: boolean;
}

export interface TitleFacts extends Choice {
  credits?: number;
  minimums: Minimum[];
  /** Any course at all: "5.0 credits in free electives (may be HIST)" */
  isFree: boolean;
  /** "in PHIL, which may include:", so that the courses under it are not all of the choice. */
  isOpen: boolean;
}

const CREDITS =
  /^\W*(?:[a-z][.)]\s*)?(?:a minimum of )?(\d+(?:\.\d+)?)\s+((?:[^\d\s]+\s+){0,3}?)(?:credits?|units?|crédits?)\b/i;
const NEGATION =
  /\b(?:not|outside|other than|excluding|except(?:ing)?|(?:with )?the exception of|hors|autres? que|sauf)\b|\bnon-/i;
const FREE = /\bfree\b/i;
/** Words of a row that lets any course count, once credits and levels are taken out. */
const ANY =
  /\b(?:additional|sufficient|further|to (?:make|complete)(?: up)?|total|for the (?:degree|program)|electives?|courses?|units?|credits?|(?:second |third )?(?:minor|major)|options|chosen|combination|any|an?|the|of|in|or|and|plus|at|cours|cr[ée]dits?|de|au choix)\b|[\W\d]/giu;
/** What a row allows at most, or suggests, says nothing about what counts. */
const ASIDE =
  /\((?:may|can) be [^)]*\)|\([^()]*\brecommended\b[^()]*\)|\(?\b(?:a )?maximum (?:of )?\d[^).]*\)?|\(?\b(?:up to|no more than|at most) \d[^).]*[).]?/gi;

const N = String.raw`(\d+(?:\.\d+)?)(?: of the \d+)? (?:optional |elective |approved )?(?:course )?(?:units?|credits?)`;
/** Up to the end of the clause, with its brackets: "in French (FLS) at the 3000 level" */
const CLAUSE = String.raw`((?:[^,;()]|\([^()]*\))*?)`;
/** "of which at least 12 units must be at the 3000 level and 3 units at the 4000 level" */
const MINIMUM = new RegExp(
  String.raw`(?<!^\W*)[,;(]?\s*(?:\b(?:with|including|of which|which|and|students must select|must include|to include)\s+)*` +
    String.raw`(?:\b(?:at least|(?:a )?minimum(?: of)?)|(?<=\b(?:to|must) include)) ${N}\b${CLAUSE}` +
    String.raw`(?:,? and (?:at least )?${N}${CLAUSE})?(?:[,;)]|\.(?!\d)|$)`,
  "gi",
);
/** "Must include credits in both PSCI and ECON" */
const BOTH = /\bmust include credits in both ([A-Z]{3,4}) and ([A-Z]{3,4})\b\.?/i;
/** Where another choice starts, which has its own subjects, faculty and exceptions. */
const OTHERWISE =
  /(?:,|;)?\s(?:and\/or|or|ou)\s(?=(?:in|from|any|(?:another|other) (?:approved|programs?)|approved courses|dans|de|d['’]autres)\b)/i;
const BELOW = /\bfrom the (?:courses|list) below\b/i;
const OTHER_PROGRAMS =
  /\bother\b.*\b(?:programs?|courses?|disciplines?)\b|\bsecondary discipline\b/i;

/** `lists` are those printed on the page, which a row can name. */
export function readTitle(title: string, catalogue: Catalogue, lists: List[] = []): TitleFacts {
  // Without "12." at the start.
  const text = title.replace(/^\d+\s*[a-z]?[.)]\s/, "");
  const credits = CREDITS.exec(text);
  // "3 intensive language course units"
  const body = credits ? `${credits[2]}${text.slice(credits[0].length)}` : text;
  const read = (part: string) => readChoice(part, catalogue, lists);

  const { rest, minimums } = cutMinimums(body, read, catalogue);
  const isFree = FREE.test(rest) && !NEGATION.test(rest.replaceAll(ASIDE, ""));
  // "…courses outside the Faculty of Science (may include ISAP 1000)"
  const [said, ...also] = rest
    .replaceAll(ASIDE, " ")
    .split(/[(,]?\s*\b(?:which |but )?(?:may|can) (?:include|be satisfied by)\b/i);
  const clauses = said.split(OTHERWISE);
  // "in ALDS, or in LING from the courses below": those courses are under the row.
  const own = clauses.length > 1 ? clauses.filter((clause) => !BELOW.test(clause)) : clauses;
  const choices = isFree ? [] : own.map(read);
  const isOpen = (also.length > 0 || own.length < clauses.length) && choices.some(isLimited);
  if (!isFree) choices.push(...also.map(read).filter(isLimited).map(onlyNamed));
  const [free] = isFree ? findLevels(said) : [];
  const levels = choices.find((choice) => choice.levels)?.levels;
  const joined = choices.map((choice) => {
    // "in PAP or in other programs at the graduate level"
    const isShared = levels && !choice.levels && choice.filters.some((f) => !f.levels);
    return isShared && !choice.isNamed ? atLevels(choice, levels) : choice;
  });
  return {
    ...(credits && { credits: Number(credits[1]) }),
    courses: [...new Set(joined.flatMap((choice) => choice.courses))],
    filters: isFree
      ? [free ? { levels: free.value } : {}]
      : mergeFilters(joined.flatMap((choice) => choice.filters)),
    minimums,
    isFree,
    isOpen,
  };
}

interface Read extends Choice {
  levels?: number[];
  /** Names courses and nothing else. */
  isNamed: boolean;
}

/** Whether a choice says what counts, and not only that somebody has to approve it. */
const isLimited = ({ courses, filters }: Choice) =>
  courses.length > 0 || filters.some((f) => f.subjects || f.faculties || f.except);
const onlyNamed = (choice: Read): Read => ({
  ...choice,
  filters: choice.filters.filter((f) => f.subjects || f.faculties),
});

/** One choice of a row: subjects, lists, faculties or courses, with their levels and exceptions. */
function readChoice(text: string, catalogue: Catalogue, lists: List[]): Read {
  // "Approved Courses Outside the Faculties of Science…" is the name of a list.
  const all = findLists(text, lists, catalogue);
  const masked = without(text, all);
  const [from, to] = negationIn(masked);
  const isRefusedAt = ({ start }: { start: number }) => start >= from && start < to;
  const [named, notNamed] = [all.filter((l) => !isRefusedAt(l)), all.filter(isRefusedAt)];
  let left = masked.slice(0, from) + " ".repeat(to - from) + masked.slice(to);
  const refusedText = masked.slice(from, to);
  const courses = findCourses(left, catalogue);
  left = without(left, courses);
  const levels = findLevels(left);
  left = without(left, levels);
  const subjects = findSubjects(left, catalogue);

  const refusedFaculties = facultiesIn(refusedText, catalogue);
  const refusedCodes = findSubjects(refusedText, catalogue).map((s) => s.value);
  // "a discipline other than Psychology outside the faculties of Science and Engineering"
  const [refusedNames] = refusedText.replace(NEGATION, "").split(/\boutside\b/i);
  const except = [
    ...refusedCodes,
    ...(refusedCodes.length > 0
      ? // "not in ARTH or Architecture"
        subjectsNamed(
          refusedCodes.reduce((left, code) => left.replace(code, ""), refusedNames),
          catalogue,
        )
      : subjectsNamed(`in ${refusedNames.replace(/^\W*in\b/i, "")}`, catalogue)),
    ...findCourses(refusedText, catalogue).flatMap((c) => c.value),
    ...notNamed.flatMap((list) => list.value.courses),
  ];
  const exceptions = except.length > 0 && { except: [...new Set(except)] };

  /** The level is said after its subjects, or before them: "4000-level COMP". */
  const levelsAt = (at: number) =>
    (levels.find((level) => level.start >= at) ?? levels.at(-1))?.value;
  const filters: CourseFilter[] = [];
  const isAlike = levels.length < 2;
  const byName = subjects.length > 0 ? [] : subjectsNamed(left, catalogue);
  const asked = [
    ...subjects.map(({ value, start }) => ({ subject: value, levels: levelsAt(start) })),
    ...byName.map((subject) => ({ subject, levels: levels.at(-1)?.value })),
  ];
  if (asked.length > 0) {
    filters.push({
      subjects: asked.map((s) =>
        s.levels && !isAlike ? { subject: s.subject, levels: s.levels } : { subject: s.subject },
      ),
      ...(isAlike && asked[0].levels && { levels: asked[0].levels }),
      ...exceptions,
    });
  }
  // "…offered by the Faculty of Science except for courses in the Faculty of Engineering"
  const allowed = facultiesIn(left, catalogue);
  const faculties =
    refusedFaculties.length > 0 && allowed.length === 0
      ? catalogue.faculties.flatMap((_, i) => (refusedFaculties.includes(i) ? [] : [i]))
      : allowed.filter((faculty) => !refusedFaculties.includes(faculty));
  const last = levels.at(-1)?.value;
  const limits = { ...(last && { levels: last }), ...exceptions };
  if (faculties.length > 0 && asked.length === 0) filters.push({ ...limits, faculties });

  const fromLists = named.map(({ value, start }) => {
    const list: Choice = { courses: value.courses, filters: value.filters };
    const limited = atLevels(list, levelsAt(start));
    // "3000-level Honours Sequence or MATH at the 4000-level"
    const kept = limited.courses.length + limited.filters.length > 0 ? limited : list;
    return {
      courses: kept.courses.filter((code) => !isRefused(code, except)),
      filters: kept.filters.map((filter) => refuse(filter, except)),
    };
  });
  filters.push(...fromLists.flatMap((list) => list.filters));

  const codes = courses.flatMap((course) => course.value).filter((code) => catalogue.course(code));
  const isPlain = left.replaceAll(ANY, "") === "" && !OTHER_PROGRAMS.test(left);
  const isNamed = courses.length > 0 && filters.length === 0;
  const isAnswered =
    filters.length > 0 ||
    named.length > 0 ||
    (courses.length > 0 && !last && !/\binclud|\bsuch as\b/i.test(text));
  if (!isAnswered) {
    const isAny = to > from ? !!limits.except : isPlain;
    filters.push({ ...limits, ...(!isAny && { approval: true as const }) });
  }
  return {
    courses: [...codes, ...fromLists.flatMap((list) => list.courses)],
    filters,
    ...(last && { levels: last }),
    isNamed: isNamed && isAnswered,
  };
}

const isRefused = (code: CourseCode, except: string[]) =>
  except.includes(code) || except.includes(code.split(" ")[0]);

/** "Science Continuation (not in BIOL)" */
function refuse(filter: CourseFilter, except: string[]): CourseFilter {
  if (except.length === 0) return filter;
  const subjects = filter.subjects?.filter(({ subject }) => !except.includes(subject));
  const isOfSubject = (code: string) => subjects?.some((s) => code.startsWith(`${s.subject} `));
  const more = subjects ? except.filter(isOfSubject) : except;
  const all = [...new Set([...(filter.except ?? []), ...more])];
  return { ...filter, ...(subjects && { subjects }), ...(all.length > 0 && { except: all }) };
}

/** "science electives (excluding TSES) at the 3000-level": what is refused ends with its bracket. */
function negationIn(text: string): [from: number, to: number] {
  const at = text.search(NEGATION);
  if (at < 0) return [text.length, text.length];
  const isInside = text.lastIndexOf("(", at) > text.lastIndexOf(")", at);
  const end = isInside ? text.indexOf(")", at) : -1;
  return [at, end < 0 ? text.length : end];
}

function cutMinimums(body: string, read: (text: string) => Read, catalogue: Catalogue) {
  const minimums: Minimum[] = [];
  const add = (credits: number, clause: string) => {
    const choice = read(clause);
    const isList = /\bfrom:?\s*$/i.test(clause) && !choice.levels;
    if (!isList && !isLimited(choice) && !choice.levels) return false;
    const title = clause.replaceAll(/^\s*(?:(?:must be|is|are|be)\s+)?|\W*$/g, "");
    minimums.push({ courses: choice.courses, filters: choice.filters, title, credits, isList });
    return true;
  };
  const rest = body
    .replaceAll(MINIMUM, (whole, first, clause, second, otherClause) => {
      const isRead = add(Number(first), clause);
      if (second) add(Number(second), otherClause);
      return isRead ? " " : whole;
    })
    .replace(BOTH, (_, ...subjects: string[]) => {
      for (const subject of subjects.slice(0, 2)) add(catalogue.usualCredits, `in ${subject}`);
      return " ";
    });
  return { rest, minimums };
}

/** Joins filters that differ only in their subjects. */
function mergeFilters(filters: CourseFilter[]): CourseFilter[] {
  const merged: CourseFilter[] = [];
  const isNew = (filter: CourseFilter) =>
    !merged.some((other) => JSON.stringify(other) === JSON.stringify(filter));
  for (const { subjects, levels, except, ...filter } of filters) {
    const isJoinable = subjects && Object.keys(filter).length === 0;
    const own = subjects?.map((s) => (s.levels || !levels ? s : { ...s, levels }));
    const same = merged.find((f) => isJoinable && f.subjects && !f.faculties && !f.approval);
    // Exceptions of another subject change nothing here, but one of a whole subject would.
    const isSafe = (except ?? []).every((code) => code.includes(" "));
    if (same && own && isSafe && (same.except ?? []).every((code) => code.includes(" "))) {
      same.subjects = [...(same.subjects ?? []).map((s) => spread(s, same.levels)), ...own];
      delete same.levels;
      const all = [...new Set([...(same.except ?? []), ...(except ?? [])])];
      if (all.length > 0) same.except = all;
    } else {
      const whole = {
        ...(subjects && { subjects }),
        ...(levels && { levels }),
        ...(except && { except }),
        ...filter,
      };
      if (isNew(whole)) merged.push(whole);
    }
  }
  return merged;
}

const spread = (s: { subject: string; levels?: number[] }, levels?: number[]) =>
  s.levels || !levels ? s : { ...s, levels };
