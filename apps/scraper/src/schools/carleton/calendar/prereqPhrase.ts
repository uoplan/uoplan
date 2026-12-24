/** Conditions of a Carleton prerequisite that are not one course: credits, standing, permission… */

import { classifyNonCourse } from "../../../catalogue/prereqNonCourse.ts";
import type { CoursePrereqKind, CoursePrereqNode } from "../../../catalogue/schema.ts";

/** The names that sentences use for subjects, as "1.0 credit in history". */
const SUBJECTS: Record<string, string[]> = {
  "Art History": ["ARTH"],
  "History and Theory of Architecture": ["ARTH"],
  Anthropology: ["ANTH"],
  Biology: ["BIOL"],
  Chemistry: ["CHEM"],
  "Classical Civilization": ["CLCV"],
  "Computer Science": ["COMP"],
  "Disability Studies": ["DBST"],
  "Earth Sciences": ["ERTH"],
  Economics: ["ECON"],
  English: ["ENGL"],
  "Environmental Studies": ["ENST"],
  "European and Russian Studies": ["EURR"],
  "Film Studies": ["FILM"],
  Geography: ["GEOG"],
  "Greek and Roman Studies": ["CLCV", "GREK", "LATN"],
  History: ["HIST"],
  Law: ["LAWS"],
  Linguistics: ["LING"],
  Mathematics: ["MATH"],
  Music: ["MUSI"],
  Philosophy: ["PHIL"],
  Physics: ["PHYS"],
  "Political Science": ["PSCI"],
  Psychology: ["PSYC"],
  Religion: ["RELI"],
  Sociology: ["SOCI"],
  "Women's and Gender Studies": ["WGST"],
};
const byName = new Map(
  Object.entries(SUBJECTS).map(([name, codes]) => [name.toLowerCase(), codes]),
);
const SUBJECT = `(?:${[...byName.keys()].sort((a, b) => b.length - a.length).join("|")}|[a-z]{3,4})`;
const SUBJECT_LIST = new RegExp(
  `^${SUBJECT}(?:(?:,\\s?|,? or | and |/)(?:in )?${SUBJECT})*(?= courses?$|$)`,
  "i",
);

const YEARS = ["first", "second", "third", "fourth"];
const LEVEL =
  /(?:\b(?:at|(beyond|above))\s+)?(?:\bthe\s+)?\b((?:\d000(?:-?(?: or |, | and |\/)-?)?)+|(?:first|second|third|fourth|[1-4](?:st|nd|rd|th))[- ]year)(?:[- ]*levels?\b)?(\s+(?:or|and)\s+(?:above|higher))?/i;

function levelsOf([, beyond, what, up]: RegExpMatchArray): number[] {
  const [first] = what.split(/[- ]/);
  const year = YEARS.indexOf(first.toLowerCase()) + 1 || Number(first.match(/^\d(?=\D)/));
  const levels = year ? [year * 1000] : (what.match(/\d000/g) ?? []).map(Number);
  if (!beyond && !up) return levels;
  const from = Math.min(...levels) + (beyond ? 1000 : 0);
  return [1000, 2000, 3000, 4000].filter((level) => level >= from);
}

function subjectsOf(text: string): string[] | undefined {
  const list = text.match(SUBJECT_LIST)?.[0];
  if (!list) return undefined;
  const names = list.match(new RegExp(SUBJECT, "gi")) ?? [];
  const codes = names.flatMap(
    (name) => byName.get(name.toLowerCase()) ?? (/^[A-Z]{3,4}$/.test(name) ? [name] : [""]),
  );
  return codes.includes("") ? undefined : [...new Set(codes)];
}

const CREDITS = /^(?:(?:a|at least|minimum|minimum of|total of) )*(\d+(?:\.\d+)?) credits? /i;
/** "a 2000-level history course", "a course in philosophy": most courses are half a credit. */
const ONE_COURSE = /^(?:at least )?(?:an?|one|any) (?=.*\bcourse\b)/i;

/** Only when all of the phrase is understood: a rule that is met too easily misleads. */
function readCredits(text: string): CoursePrereqNode | undefined {
  const start = text.match(CREDITS) ?? text.match(ONE_COURSE);
  if (!start) return undefined;
  const rest = text.slice(start[0].length);
  const level = rest.match(LEVEL);
  const levels = level ? levelsOf(level) : undefined;
  const what = (level ? rest.replace(level[0], " ") : rest)
    .replace(/\((?:or equivalent|if applicable)\)|, any level/, "")
    // The codes in brackets say it better than the name: "Greek Studies (CLCV, GREK)".
    .replace(/^.*\(((?:[A-Z]{3,4}(?:, or |, | or )?)+)\)?$/, "in $1")
    .replaceAll(/\s+/g, " ")
    .trim()
    .replace(/^course (?=in )/, "")
    .replace(/^(?:in|of) (?:any of )?/, "");
  const node = { type: "non_course" as const, text, credits: Number(start[1] ?? 0.5) };
  if (!what && levels) return { ...node, levels };
  const disciplines = subjectsOf(what);
  if (!disciplines) return undefined;
  if (!levels) return { ...node, disciplines };
  const disciplineLevels = disciplines.map((discipline) => ({ discipline, levels }));
  return { ...node, disciplines, disciplineLevels };
}

const KINDS: [CoursePrereqKind, RegExp][] = [
  ["coursework", /^(?:(?:satisfactory|successful) )?completion\b/i],
  ["equivalent", /^(?:an? |the |their )?(?:[A-Z]{4} )?equivalents?\b/i],
  ["highschool", /\bgrade[- ]1[0-2]\b|\b4U\b/i],
  ["language", /\bplacement (?:test|by)\b|\bproficiency\b/i],
  ["audition", /\baudition\b/i],
  ["knowledge", /^(?:an? )?(?:knowledge|ability)\b/i],
];
/** Whichever is said first is what the phrase is about. */
const PERMISSION_OR_STANDING =
  /\b(permission|approval|approved|acceptance|agreement)\b|\b(?:standing|status|overall grade|enrol|regist|restricted|students?|eligib|open (?:only )?to|C?GPA)/i;

export function readPhrase(text: string): CoursePrereqNode {
  const credits = readCredits(text);
  if (credits) return credits;
  const first = text.match(PERMISSION_OR_STANDING);
  const kind =
    KINDS.find(([, pattern]) => pattern.test(text))?.[0] ??
    (first ? (first[1] ? "permission" : "standing") : classifyNonCourse(text));
  return { type: "non_course", text, ...(kind ? { kind } : {}) };
}
