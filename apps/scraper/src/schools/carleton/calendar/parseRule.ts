/** Reads a program rule written as a sentence: "4.0 credits in COMP at the 3000-level". */

import type { ProgramRequirement } from "../../../catalogue/schema.ts";
import { normalizeWhitespace } from "../../../shared/text.ts";

type RequirementParse = {
  requirement: ProgramRequirement;
  /** False when nothing but the text could be kept. */
  parsed: boolean;
};

const SUBJECT_LIST = String.raw`[A-Z]{3,4}\b(?:\s*(?:,|/|\bor\b|\band\b)\s*(?:(?:or|and)\s+)?[A-Z]{3,4}\b)*`;
/** "not in ANTH or SOCI", "(not CHEM or ERTH)"; not "excluding LING 1100". */
const EXCLUDED_SUBJECTS = new RegExp(
  String.raw`\b(?:[Nn]ot(?:\s+in)?|[Ee]xcluding)\s+(${SUBJECT_LIST})(?!\s*\d)`,
);

/** Subjects on their own, not in "COMP 1005" but in "COMP 4000-level". */
function subjectCodes(text: string, knownSubjects?: ReadonlySet<string>): string[] {
  const codes = Array.from(text.matchAll(/\b([A-Z]{3,4})\b(?!\s*\d{4}\b(?!-))/g), (m) => m[1]);
  return Array.from(new Set(codes)).filter((code) => knownSubjects?.has(code) ?? true);
}

/** "in COMP or MATH at the 4000-level", "4000-level COMP", "COMP at the 4000-level" */
function parseDisciplines(text: string, knownSubjects?: ReadonlySet<string>): string[] {
  const positive = text.split(/\b(?:not|excluding|except)\b/i)[0];
  const places = [
    /\b(?:in|from)\s+(.+?)(?:\s+at\s+the\b|$)/i,
    /\d000[- ]levels?\s+(.+)$/i,
    /^(.*)\s+at\s+the\s+\d000/i,
  ];
  return (
    places
      .map((place) => subjectCodes(place.exec(positive)?.[1] ?? "", knownSubjects))
      .find((codes) => codes.length > 0) ?? []
  );
}

function parseLevels(text: string): number[] | undefined {
  const source =
    text.match(/\bat\s+the\s+(.+?)[-–— ]*levels?\b/i)?.[1] ??
    text.match(/((?:\b\d000\b(?:[-–—,\s]|or|and)*)+)levels?\b/i)?.[1];
  const numbers = Array.from(source?.matchAll(/\b(\d000)\b/g) ?? [], (match) => Number(match[1]));
  if (numbers.length === 0) return undefined;
  if (/or\s+(?:above|higher)/i.test(text)) {
    for (let level = Math.max(...numbers) + 1000; level <= 4000; level += 1000) numbers.push(level);
  }
  return Array.from(new Set(numbers)).sort((a, b) => a - b);
}

function cleanRequirementTitle(text: string): string {
  return normalizeWhitespace(text).replace(/\s+\.$/, ".");
}

const CREDITS = /(\d+(?:\.\d+)?)\.?\s*(?:course\s+)?credits?\b/i;
/** "Sufficient free electives to make 20.0 credits", "at most 2.0 credits" */
const OTHER_CREDITS =
  /\b(?:sufficient|two|must|make|making|total|reach|at (?:most|least)|(?:no )?more than|maximum|minimum|up to)\b/i;

/** What a rule asks for. List numbers, course levels and limits don't count. */
export function parseStatedCredits(text: string): number | undefined {
  const match = CREDITS.exec(text);
  if (!match || OTHER_CREDITS.test(text.slice(0, match.index))) return undefined;
  return Number(match[1]);
}

/** The one subject that a rule is about, for the rules under it that name none. */
export function subjectNamed(
  text: string,
  knownSubjects?: ReadonlySet<string>,
): string | undefined {
  const [subject, ...others] = parseDisciplines(text, knownSubjects);
  return others.length === 0 ? subject : undefined;
}

/** `subject` is what the rows around the rule are about: "1.0 credit at the 3000-level". */
export function readRule(
  text: string,
  credits?: number,
  knownSubjects?: ReadonlySet<string>,
  subject?: string,
): RequirementParse {
  const title = cleanRequirementTitle(text);
  const stated = credits ?? parseStatedCredits(title);
  const excluded = subjectCodes(title.match(EXCLUDED_SUBJECTS)?.[1] ?? "", knownSubjects);
  const levels = parseLevels(title);
  const base = {
    title,
    ...(stated !== undefined && { credits: stated }),
    ...(excluded.length > 0 && { excluded_disciplines: excluded }),
  };
  const found = (requirement: ProgramRequirement) => ({ parsed: true, requirement });

  if (/\bfree electives?\b/i.test(title)) return found({ type: "free_elective", ...base });

  const disciplines = parseDisciplines(title, knownSubjects);
  const isOnlyLevel =
    /^\W*(?:[a-z][.)]\s)?[\d.]+ credits? at the [\d-]+ ?level(?: or (?:above|higher))?$/i;
  if (disciplines.length === 0 && subject && isOnlyLevel.test(title)) disciplines.push(subject);
  if (disciplines.length > 0) {
    const disciplineLevels = disciplines.map((discipline) => ({
      discipline,
      ...(levels && { levels }),
    }));
    return found({ type: "discipline_elective", ...base, disciplineLevels });
  }
  if (excluded.length > 0) {
    return found({ type: "non_discipline_elective", ...base, ...(levels && { levels }) });
  }
  return { parsed: false, requirement: { type: "elective", ...base } };
}
