/** Finds the courses, subjects, levels and faculties that a piece of catalogue text names. */

import type { CourseCode } from "@uoplan/data/schema";
import type { Catalogue } from "./catalogue.ts";

/** Something found in a text, from `start` up to `end`. */
export interface Found<T> {
  start: number;
  end: number;
  value: T;
}

export const find = <T>(
  text: string,
  pattern: RegExp,
  read: (match: RegExpExecArray) => T | undefined,
): Found<T>[] =>
  [...text.matchAll(pattern)].flatMap((match) => {
    const value = read(match as RegExpExecArray);
    return value === undefined
      ? []
      : [{ start: match.index, end: match.index + match[0].length, value }];
  });

/** The text with what was found taken out, at the same length. */
export const without = (text: string, found: Found<unknown>[]): string =>
  found.reduce(
    (left, { start, end }) => left.slice(0, start) + " ".repeat(end - start) + left.slice(end),
    text,
  );

/** "FREN 3200 series of courses" is every course from FREN 3200 to FREN 3299. */
function inSeries(subject: string, start: string, catalogue: Catalogue): CourseCode[] {
  const codes = Array.from({ length: 100 }, (_, i) => `${subject} ${Number(start) * 100 + i}`);
  return codes.filter((code) => catalogue.course(code));
}

export const findCourses = (text: string, catalogue: Catalogue): Found<CourseCode[]>[] => [
  ...find(text, /\b([A-Z]{3,4}) (\d\d)00 series(?: of courses)?/g, (m) =>
    inSeries(m[1], m[2], catalogue),
  ),
  ...find(text, /\b([A-Z]{3,4}) (\d{4,5}[A-Z]?)\b(?!-level| series)/g, (m) => [`${m[1]} ${m[2]}`]),
];

/** Subject codes on their own, not as part of a course code. */
export const findSubjects = (text: string, catalogue: Catalogue): Found<string>[] =>
  find(text, /\b[A-Z]{3,4}\b(?! \d{4}[^-])(?! \d{4}$)/g, (m) =>
    catalogue.isSubject(m[0]) ? m[0] : undefined,
  );

const NUMBERS = String.raw`[1-9]000(?:-?[ ,/–-]*(?:(?:or|and|to|ou|et|à) )?(?:the )?[1-9]000)*`;
const LEVELS = new RegExp(
  String.raw`(?<![A-Z] |\d)(?:(?:[Aa]t|au|de) )?(?:the |any |level |niveau )*(${NUMBERS})[ –-]*(?:[Ll]evel|niveau)?s?` +
    String.raw`( (?:or|and) (?:above|higher)| ou plus)?`,
  // Not "i", because "MATH 3000" is a course and "the 3000" is not.
  "g",
);
const GRADUATE =
  /\b(?:at the )?(?<!under)graduate level\b|\baux? (?:cycles|études) supérieure?s\b/gi;

/** "at the 3000 or 4000 level", "at the 2000-level or higher", "below the 4000-level" */
export function findLevels(text: string): Found<number[]>[] {
  const graduate = find(text, GRADUATE, () => [5000, 6000, 7000, 8000, 9000]);
  if (!/level|leve\b|niveau/i.test(text)) return graduate;
  const numbered = find(text, LEVELS, ([, numbers, above]) => {
    const levels = [...numbers.matchAll(/[1-9]000/g)].map(([level]) => Number(level));
    // "at the 2000-4000 level" has 3000 in it.
    const isRange = /^\d000 ?(?:-|–|to|à) ?\d000$/.test(numbers);
    const last = above ? 5000 : isRange ? levels[1] : 0;
    for (let level = levels.at(isRange ? 0 : -1)! + 1000; level <= last; level += 1000) {
      levels.push(level);
    }
    return [...new Set(levels)].toSorted((a, b) => a - b);
  });
  return [
    ...numbered.map((found) => {
      const below = /\bbelow (?:the )?$/i.exec(text.slice(0, found.start));
      if (!below) return found;
      const levels = [1000, 2000, 3000, 4000].filter((level) => level < found.value[0]);
      return { ...found, start: below.index, value: levels };
    }),
    ...graduate,
  ];
}

const topicOf = (faculty: string) =>
  faculty.replace(/^(?:Faculty of|Faculté d(?:es |e |[’']))/, "").trim();

/** "outside the faculties of Business, Science and Engineering", and also "in science". */
export function facultiesIn(text: string, catalogue: Catalogue): number[] {
  const [, listed = ""] = /\bfacult\p{L}*(.*)/iu.exec(text) ?? [];
  const bare =
    /\bin (Science)\b(?! \p{Lu})|\b(Engineering) (?:course|elective)|^(Engineering)\b(?! and)|\b(Science) Faculty\b/iu.exec(
      text,
    ) ?? [];
  /** "Engineering" stands for "Engineering and Design", and "Business" for its school. */
  const short = listed ? listed.split(/,|\band\b|\bor\b|\bet\b|\bou\b|\bof\b|\bthe\b/) : [];
  const names = [...short, ...bare.slice(1).filter(Boolean)].map((name) =>
    name.trim().toLowerCase(),
  );
  return catalogue.faculties.flatMap(({ name, nameFr }, i) => {
    const isNamed = [name, nameFr].some((full) => {
      // "Faculty of Law - Civil Law" is meant by "Faculty of Law".
      const [faculty] = full.split(" - ");
      const topic = topicOf(faculty);
      if (topic === faculty) {
        return (
          text.includes(faculty) || names.includes(faculty.split(" of ").at(-1)!.toLowerCase())
        );
      }
      if (new RegExp(`\\b${topic}(?![\\p{L}])`, "u").test(listed)) return true;
      const [first] = topic.toLowerCase().split(" and ");
      return names.includes(first);
    });
    return isNamed ? [i] : [];
  });
}

/** Words around the name of a subject that say nothing about it. */
const AROUND =
  /^(?:the|in|any|other|additional)\s|\s(?:courses?|electives?|seminars?(?:\(s\))?|discipline)$|[:.()]/gi;

/**
 * Subjects by their names, as in "in Greek or Latin". Nothing when a name in the row is not one
 * of a subject, because the row then asks for something else too.
 */
export function subjectsNamed(text: string, catalogue: Catalogue): string[] {
  const place = /(?:\b(?:in|from)|^\W*or)\s+(?:electives in )?(.+)$/i.exec(text)?.[1] ?? "";
  // "in Health Sciences, including courses from Biology and Psychology"
  const [names] = place
    .replace(/,? including courses from\b/i, ",")
    .split(/\b(?:including|and satisfying|which|chosen|with|for|to)\b/i);
  // "Global and International Studies" is one name.
  const whole = catalogue.named(clean(names));
  if (whole.length > 0) return whole;
  const each = names.split(/,|\/|\band\/or\b|\bor\b|\bou\b/).flatMap((name) => {
    const isOne = catalogue.named(clean(name)).length > 0;
    return isOne ? clean(name) : name.split(/\band\b/).map(clean);
  });
  const subjects = each.filter(Boolean).map((name) => catalogue.named(name));
  return subjects.every((codes) => codes.length > 0) ? subjects.flat() : [];
}

function clean(name: string): string {
  const cleaned = name.trim().replaceAll(AROUND, "").trim();
  return cleaned === name ? cleaned : clean(cleaned);
}
