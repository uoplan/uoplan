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

function subjectCodes(text: string, knownSubjects?: ReadonlySet<string>): string[] {
  const codes = Array.from(text.matchAll(/\b([A-Z]{3,4})\b/g), (match) => match[1]);
  return Array.from(new Set(codes)).filter((code) => knownSubjects?.has(code) ?? true);
}

function parseDisciplines(text: string, knownSubjects?: ReadonlySet<string>): string[] {
  const positive = text.split(/\b(?:not|excluding|except)\b/i)[0];
  const afterIn = positive.match(/\b(?:in|from)\s+(.+)$/i)?.[1] ?? "";
  return subjectCodes(afterIn.split(/\bat\s+the\b/i)[0], knownSubjects);
}

function parseDisciplineLevels(text: string): number[] | undefined {
  const normalized = text.replaceAll(/[–—]/g, "-");
  const levelClause = normalized.match(/\bat\s+the\s+(.+?)\s*[- ]?levels?\b/i);
  const simpleLevelClause = normalized.match(/\bat\s+the\s+(\d000)\s*[- ]?level\b/i);
  const source = levelClause?.[1] ?? simpleLevelClause?.[1];
  if (!source) return undefined;
  const numbers = Array.from(source.matchAll(/\b(\d000)\b/g), (match) =>
    Number.parseInt(match[1], 10),
  );
  if (numbers.length === 0) return undefined;
  if (/or\s+above|or\s+higher/i.test(normalized)) {
    const start = Math.min(...numbers);
    const levels: number[] = [];
    for (let level = start; level <= 4000; level += 1000) levels.push(level);
    return levels;
  }
  return Array.from(new Set(numbers)).sort((a, b) => a - b);
}

function cleanRequirementTitle(text: string): string {
  return normalizeWhitespace(text).replace(/\s+\.$/, ".");
}

/** Credits stated in prose; list numbers and course levels don't count. */
export function parseStatedCredits(text: string): number | undefined {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:course\s+)?credits?\b/i);
  return match ? Number.parseFloat(match[1]) : undefined;
}

export function readRule(
  text: string,
  credits?: number,
  knownSubjects?: ReadonlySet<string>,
): RequirementParse {
  const title = cleanRequirementTitle(text);
  const effectiveCredits = credits ?? parseStatedCredits(title);
  const excluded = subjectCodes(title.match(EXCLUDED_SUBJECTS)?.[1] ?? "", knownSubjects);
  const exclusions = excluded.length > 0 ? { excluded_disciplines: excluded } : {};

  if (/\bfree electives?\b/i.test(title)) {
    return {
      parsed: true,
      requirement: { type: "free_elective", title, credits: effectiveCredits, ...exclusions },
    };
  }

  const disciplines = parseDisciplines(title, knownSubjects);
  if (disciplines.length > 0) {
    const levels = parseDisciplineLevels(title);
    return {
      parsed: true,
      requirement: {
        type: "discipline_elective",
        title,
        credits: effectiveCredits,
        disciplineLevels: disciplines.map((discipline) => ({
          discipline,
          ...(levels ? { levels } : {}),
        })),
        ...exclusions,
      },
    };
  }

  if (excluded.length > 0) {
    const levels = parseDisciplineLevels(title);
    return {
      parsed: true,
      requirement: {
        type: "non_discipline_elective",
        title,
        credits: effectiveCredits,
        ...(levels ? { levels } : {}),
        ...exclusions,
      },
    };
  }

  return {
    parsed: false,
    requirement: { type: "elective", title, credits: effectiveCredits },
  };
}
