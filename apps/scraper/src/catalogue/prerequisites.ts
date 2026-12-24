// Course prerequisite parsing entry point. Turns raw catalogue prose into a
// structured CoursePrereqNode tree. Implementation is split across cohesive
// siblings; this file owns the top-level clause-splitting orchestration and
// re-exports the public API.
//
//   prereqText.ts      — leaf text primitives (split/credit/discipline)
//   prereqSentence.ts  — extract the prerequisite sentence from bilingual prose
//   prereqNonCourse.ts — classify + enrich opaque non-course requirements
//   prereqClause.ts    — recursive clause → CoursePrereqNode parser

import type { CoursePrereqNode } from "./schema.ts";
import { annotateNonCourseKinds, isGradeIndicator } from "./prereqNonCourse.ts";
import { parsePrereqClause } from "./prereqClause.ts";
import { splitTopLevel } from "./prereqText.ts";

export { classifyNonCourse, parseLevelsFromClause } from "./prereqNonCourse.ts";
export { extractPrereqSentence } from "./prereqSentence.ts";
export { extractDisciplines, parseCreditRequirement } from "./prereqText.ts";

const CODE = String.raw`[A-Z]{3,4}\s?\d{4,5}`;

/** Rewrites (or removes) catalogue phrasings the clause parser would misread. */
const REWRITES: Array<[RegExp, string]> = [
  // Soft hyphens break token and parenthesis boundaries.
  [/\u00ad/g, ""],
  [/\s+/g, " "],
  // "ESL 1211.These units …"
  [/(?<=\d{4}|[a-zé]{3})\.(?=[A-Z][a-z])/g, ". "],
  // Excluded courses / elective restrictions are not prerequisites.
  [
    /\.?\s*(?:These (?:units|credits) exclude|Ces crédits excluent|This course cannot|Ce cours ne peut pas)\b.*$/i,
    "",
  ],
  // "A or B are corequisite to <this course>", "… / Prerequisite for <this course>"
  [
    new RegExp(
      String.raw`\s+(?:are|is|sont|est)\s+(?:co-?requisites?\s+(?:to|for)|concomitants?\s+à)\s+${CODE}`,
      "gi",
    ),
    "",
  ],
  [/^(?:The courses|Les cours)\s+(?=\()/i, ""],
  [/\s*\/\s*Prerequisite (?:for|to) .*$/i, ""],
  // Recommendations are not requirements.
  [new RegExp(String.raw`\s*\([^()]*${CODE}[^()]*\b(?:recommend|recommand)[^()]*\)`, "gi"), ""],
  [
    new RegExp(
      String.raw`,?\s*(?:with\s+)?${CODE}(?:\s*(?:,|and|et)\s*${CODE})*\s*(?:is |being |étant )?(?:highly |strongly |fortement )?(?:recommended|recommandés?)`,
      "gi",
    ),
    "",
  ],
  // Language marker, decimal comma, "cr." abbreviation.
  [/\s*\((?:ANG|FRA?)\)$/, ""],
  [/(\d),(?=\d(?!\d))/g, "$1."],
  [/(\d)\s*cr\.(?![)\w])/g, "$1 crédits"],
  // "CHM 3000 level" is a level, not a course.
  [/\b([A-Z]{3}) (?=\d000[- ]level)/g, "($1) "],
  // Keep level ranges from being split on their "or"/"and".
  [/\b(\d000) (?:and|et) (?=\d000[- ]level\b)/g, "$1/"],
  [
    /(\d000[- ]level|\b(?:level|niveau) \d000) (?:or|ou|and|et) (above|higher|sup[ée]rieur|plus)\b/gi,
    "$1 (or $2)",
  ],
  // "(PHY 1321 or 1331)" and "BUSI 1011 (or BUSI 1004)"
  [/\(([A-Z]{3,4}) (\d{4}) (or|ou) (?=\d{4}\))/g, "($1 $2 $3 $1 "],
  [/\b([A-Z]{4} \d{4}) \(or ([A-Z]{4} \d{4})\)/g, "($1 or $2)"],
];

function normalizePrereqText(text: string): string {
  let body = REWRITES.reduce((s, [from, to]) => s.replace(from, to), text).trim();
  // uOttawa graduate MAT courses list Carleton equivalents: "MAT 3120 (MATH 3001)".
  if (/\bMAT \d{4}/.test(body)) {
    body = body.replaceAll(/\s*\((?:MATH|STAT) \d{4}[^()]*\)/g, "");
  }
  return body;
}

export function parseCoursePrerequisites(text: string): CoursePrereqNode | undefined {
  const body = normalizePrereqText(text);
  if (!body) return undefined;
  if (/^\(?(?:sugg[^)]*\)|it is (?:strongly )?recommended\b)/i.test(body)) {
    return { type: "non_course", text: body, kind: "recommended" };
  }

  // Split on semicolons or periods, but not:
  // - periods within decimal numbers (e.g., 7.5)
  // - periods in common abbreviations (e.g., B.Com, B.A. - period followed by uppercase letter)
  // - periods followed by ' or' (e.g., 'equivalent. or')
  const clauseSeparators = /;|(?<!\d)\.(?!\d)(?!\s+or\s)(?![a-z]\b)(?!\s*[A-Z])/i;
  const clauses = splitTopLevel(body, clauseSeparators);
  const clauseNodes: CoursePrereqNode[] = [];

  for (const clause of clauses) {
    if (!clause) continue;
    // Skip grade indicators like (M), (B+), (B+ or higher)
    if (isGradeIndicator(clause)) continue;
    const node = parsePrereqClause(clause);
    if (node) clauseNodes.push(node);
  }

  if (clauseNodes.length === 0) return undefined;
  if (clauseNodes.length === 1) return annotateNonCourseKinds(clauseNodes[0]);

  return annotateNonCourseKinds({
    type: "and_group",
    children: clauseNodes,
  });
}
