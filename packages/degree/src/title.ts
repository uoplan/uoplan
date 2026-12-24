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

export interface TitleFacts {
  credits?: number;
  codes: CourseCode[];
  filter: CourseFilter;
}

const CREDITS =
  /^\W*(?:[a-z][.)]\s*)?(\d+(?:\.\d+)?)\s+(?:[^\d\s]+\s+){0,3}?(?:credits?|units?|crédits?)\b/i;
const NEGATION = /\b(?:not|outside|other than|excluding|except|hors|autres? que|sauf)\b|\bnon-/i;
const PLAIN_ELECTIVE =
  /\bfree\b|^\W*\d+ (?:additional )?(?:elective course|elective|crédits de cours au choix|course) units?(?: (?:of|in) (?:free )?electives?)?(?: (?:or|plus|and) (?:a )?minor)?\W*$|^\W*\d+ crédits (?:de cours )?au choix\W*$|combination of/i;

export function readTitle(title: string, catalogue: Catalogue): TitleFacts {
  // Without "12." at the start.
  const text = title.replace(/^\d+\s*[a-z]?[.)]\s/, "");
  const credits = CREDITS.exec(text);
  // "…courses outside the Faculty of Science (may include ISAP 1000)"
  const [limits, also = ""] = text.split(/\b(?:may|can) include\b/i);
  const cut = limits.search(NEGATION);
  const allowed = cut < 0 ? limits : limits.slice(0, cut);
  const refused = cut < 0 ? "" : limits.slice(cut);

  const codes = [...codesIn(allowed), ...codesIn(also)];
  const levels = levelsIn(allowed);
  const subjects = subjectsIn(allowed, catalogue);
  const refusedFaculties = facultiesIn(refused, catalogue);
  const except = [...subjectsIn(refused, catalogue), ...codesIn(refused)];

  const filter: CourseFilter = {};
  if (subjects.length > 0) filter.subjects = subjects.map((subject) => ({ subject }));
  if (levels.length > 0) filter.levels = levels;
  const faculties =
    refusedFaculties.length > 0
      ? catalogue.faculties.flatMap((_, i) => (refusedFaculties.includes(i) ? [] : [i]))
      : facultiesIn(allowed, catalogue);
  if (faculties.length > 0) filter.faculties = faculties;
  if (except.length > 0) filter.except = except;
  const isLimited = subjects.length > 0 || faculties.length > 0 || except.length > 0;
  if (!isLimited && !PLAIN_ELECTIVE.test(text)) filter.approval = true;

  return {
    ...(credits && { credits: Number(credits[1]) }),
    codes,
    filter,
  };
}

function codesIn(text: string): CourseCode[] {
  return [...text.matchAll(/\b([A-Z]{3,4}) (\d{4,5}[A-Z]?)\b/g)]
    .filter((m) => !text.slice(m.index + m[0].length).startsWith("-level"))
    .map((m) => `${m[1]} ${m[2]}`);
}

/** Subject codes on their own, not as part of a course code. */
function subjectsIn(text: string, catalogue: Catalogue): string[] {
  const words = text.matchAll(/\b[A-Z]{3,4}\b(?! \d{4}[^-])(?! \d{4}$)/g);
  return [...new Set([...words].map((m) => m[0]).filter(catalogue.isSubject))];
}

/** "at the 3000 or 4000 level", "at the 2000-level or higher", "at level 3000" */
function levelsIn(text: string): number[] {
  const levels = [...text.matchAll(/(?<!\d|[A-Z] )([1-6])000\b/g)].map((m) => Number(m[1]) * 1000);
  if (!/level|niveau/i.test(text) || levels.length === 0) return [];
  if (/(?:or|and) (?:above|higher)|ou plus/i.test(text)) {
    for (let level = Math.max(...levels) + 1000; level <= 5000; level += 1000) levels.push(level);
  }
  return [...new Set(levels)];
}

function facultiesIn(text: string, catalogue: Catalogue): number[] {
  return catalogue.faculties.flatMap(({ name, nameFr }, i) => {
    const isNamed = [name, nameFr].some((full) => {
      // "Faculty of Law - Civil Law" is meant by "Faculty of Law".
      const [faculty] = full.split(" - ");
      const topic = faculty.replace(/^(?:Faculty of|Faculté d(?:es |e |[’']))/, "");
      if (topic === faculty) return text.includes(faculty);
      return /\bfacult/i.test(text) && new RegExp(`\\b${topic}(?![\\p{L}])`, "u").test(text);
    });
    return isNamed ? [i] : [];
  });
}
