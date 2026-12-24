/** The rules of the clause parser that look at one piece of text and no further. */

import { extractCourseCodes } from "../shared/text.ts";
import { enrichNonCourseWithLevels } from "./prereqNonCourse.ts";
import {
  creditDisciplines,
  extractDisciplines,
  parseCreditRequirement,
  splitTopLevel,
} from "./prereqText.ts";
import type { CoursePrereqNode } from "./schema.ts";

// Common abbreviations that shouldn't trigger splits
const ABBREVIATIONS = new Set(["b.com", "m.com", "b.a", "m.a", "m.sc", "ph.d", "b.mus", "b.eng"]);

const PERMISSION =
  /^(?:the |la |l['’])?(?:permission|approval|approbation|autorisation|consent)\b(?!.* (?:or|ou) )/;

export function hasTopLevelOr(text: string): boolean {
  return splitTopLevel(text, /\s+(?:or|ou)\s+/i).length > 1;
}

export function shouldSplitPrereqAndAt(left: string, right: string): boolean {
  const leftTrim = left.trim().toLowerCase();
  const rightRaw = right.trim();
  const rightTrim = rightRaw.toLowerCase();

  // Check if left ends with an abbreviation like B.Com
  const leftEnd = leftTrim.slice(-6).toLowerCase();
  for (const abbrev of ABBREVIATIONS) {
    if (leftEnd.includes(abbrev)) return false;
  }

  // A leading "(" or a leading course code only forces an AND-split when the right
  // operand has no top-level or/ou — otherwise OR binds wider (e.g. "A and B or C" is
  // "(A and B) or C", not "A and (B or C)") and we defer to the OR split.
  if (rightTrim.startsWith("(") && !hasTopLevelOr(rightRaw)) return true;
  if (/^[A-Z]{3,4}\s*\d{4}/.test(rightRaw) && !hasTopLevelOr(rightRaw)) return true;
  if (leftTrim.endsWith(")")) return true;

  if (PERMISSION.test(rightTrim)) return true;

  // Only split on digit if it looks like a credit count (1-3 digits, not 4-digit level/course code)
  const creditMatch = rightTrim.match(/^(\d+)\s/);
  if (creditMatch) {
    const num = creditMatch[1];
    // 4-digit numbers are likely course codes or levels, not credit counts
    if (num.length === 4) return false;
    return true;
  }

  return false;
}

export function shouldSplitPrereqEtAt(left: string, right: string): boolean {
  const leftTrim = left.trim().toLowerCase();
  const rightRaw = right.trim();
  const rightTrim = rightRaw.toLowerCase();
  if (rightTrim.startsWith("(") && !hasTopLevelOr(rightRaw)) return true;
  if (/^[A-Z]{3,4}\s*\d{4}/.test(rightRaw) && !hasTopLevelOr(rightRaw)) return true;
  if (leftTrim.endsWith(")")) return true;
  if (/^\d+(?:\.\d+)?\s/.test(rightTrim) || PERMISSION.test(rightTrim)) return true;
  return false;
}

export function parseExplicitCreditPool(inner: string): CoursePrereqNode | undefined {
  const credits = parseCreditRequirement(inner);
  if (credits === undefined) return undefined;
  if (
    !/\b(?:from|among|parmi|parmis|of the following|de la liste suivante|des cours suivants)\b/i.test(
      inner,
    )
  ) {
    return undefined;
  }
  const codes = extractCourseCodes(inner);
  if (codes.length === 0) return undefined;
  const firstCode = inner.search(/\b[A-Z]{3,4}\s*\d{4}\b/);
  const preCode = firstCode >= 0 ? inner.slice(0, firstCode) : inner;
  if (
    !/\b(?:from|among|parmi|parmis|of the following|de la liste suivante|des cours suivants)\b/i.test(
      preCode,
    )
  ) {
    return undefined;
  }
  return {
    type: "non_course",
    text: inner,
    credits,
    children: codes.map((code) => ({ type: "course", code })),
  };
}

/** A `non_course` credit pool with whatever discipline/level limits its text states. */
export function creditNode(
  text: string,
  credits: number | undefined,
  levelText = text,
): CoursePrereqNode {
  const disciplines = credits === undefined ? extractDisciplines(text) : creditDisciplines(text);
  return enrichNonCourseWithLevels(
    {
      type: "non_course",
      text,
      credits,
      ...(disciplines.length > 0 ? { disciplines } : {}),
    },
    levelText,
  );
}
