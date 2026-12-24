/**
 * Reads the prerequisites of a course. `prereqSentence.ts` finds the sentence, this file cuts
 * it into clauses, and `prereqClause.ts` reads those.
 */

import type { CoursePrereqNode } from "./schema.ts";
import { putAtomsBack, takeAtoms } from "./prereqAtoms.ts";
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
  // The code the course itself had before.
  [/\.?\s*\(?(?:Previously|Formerly|Ant[ée]rieurement|Anciennement)\s+[^()]*\)?/gi, ""],
  // Whoever it is about.
  [/^L['’][ée]tudiant ou l['’][ée]tudiante\s+/i, ""],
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
  // "six course units"
  ...Object.entries({ three: 3, trois: 3, six: 6, nine: 9, neuf: 9 }).map(
    ([word, number]): [RegExp, string] => [
      new RegExp(
        String.raw`\b${word} (?=(?:(?:autres|university|course) )*(?:units|cr[ée]dits)\b)`,
        "gi",
      ),
      `${number} `,
    ],
  ),
  // "six 1000-level PHI credits and three PHI credits at the 2000 level"
  [/\bsix (?=\d000-level [A-Z]{3} credits\b)/g, "6 "],
  [/\bthree (?=[A-Z]{3} credits\b)/g, "3 "],
  [/\b(\d+) (\d000)-level ([A-Z]{3}) credits\b/g, "$1 $3 credits at the $2 level"],
  // "A or equivalent, B": the comma asks for both.
  [new RegExp(String.raw`(${CODE} (?:or|ou) (?:l['’])?[ée]quivalent), `, "g"), "($1), "],
  // MAT 1702 lists what it accepts, and only the last comma became an "ou".
  [/(\(MHF4U\)), (MAT \d{4}), (?=MAT \d{4} ou )/, "$1 ou $2 ou "],
  // Language marker, decimal comma, "cr." abbreviation.
  [/\s*\((?:ANG|FRA?)\)$/, ""],
  [/(\d),(?=\d(?!\d))/g, "$1."],
  [/(\d)\s*cr\.(?![)\w])/g, "$1 crédits"],
  // "CHM 3000 level" is a level, not a course.
  [/\b([A-Z]{3}) (?=\d000[- ]level)/g, "($1) "],
  [/\b(the \d000)-(?=level\b)/g, "$1 "],
  [/\b(niveau \d000) (?:et|ou) (?=\d000\b)/g, "$1/"],
  // "4U ou CPO physique, MAT 1720 ou MAT 1721": the physics and one of the two.
  [
    /^(OAC|4U) (?:or|ou) (4U|CPO) (physics|physique), ([A-Z]{3} \d{4}(?: (?:or|ou) [A-Z]{3} \d{4})*)$/i,
    "$1/$2 $3, ($4)",
  ],
  [/^(MAT \d{4})\/Math\. (?=4U)/, "$1 ou "],
  // "6 units in Visual Arts (ARV), Music (MUS), or Theatre (THE)"
  [/(\([A-Z]{3}\)), [^(),]+ (\([A-Z]{3}\)),? (?:or|ou) [^(),]+ (\([A-Z]{3}\))/g, "$1 or $2 or $3"],
  // "81 crédits et une moyenne de 8.0 incluant A, B"
  [/( et une moyenne [^,]*?) (incluant .+)$/, " $2$1"],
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
  // "(A ou (B, C)" lacks its last parenthesis.
  const open = body.split("(").length - body.split(")").length;
  return open === 1 ? `${body})` : body;
}

/** "GNG 1103 for chemical engineering; SEG 2900 for software engineering": one of them. */
function parseByProgram(clauses: string[]): CoursePrereqNode | undefined {
  const courses = clauses.map((c) => c.match(/^([A-Z]{3} \d{4}) (?:for|pour) (?!.*\d{4})/)?.[1]);
  if (clauses.length < 2 || courses.includes(undefined)) return undefined;
  return { type: "or_group", children: courses.map((code) => ({ type: "course", code })) };
}

export function parseCoursePrerequisites(text: string): CoursePrereqNode | undefined {
  const { text: body, atoms } = takeAtoms(normalizePrereqText(text));
  const node = parseSentence(body);
  return node && oneLanguage(putAtomsBack(node, atoms));
}

/** Nobody needs both ANP 1107 and ANP 1507, which is the same course in French. */
function oneLanguage(node: CoursePrereqNode): CoursePrereqNode {
  const children = node.children?.map(oneLanguage);
  if (!children) return node;
  if (node.type !== "and_group") return { ...node, children };
  const rest: CoursePrereqNode[] = [];
  for (const child of children) {
    const [subject, number] = child.code?.split(" ") ?? [];
    const twin = rest.findIndex((r) => r.code === `${subject} ${Number(number) - 400}`);
    if (twin === -1) rest.push(child);
    else rest[twin] = { type: "or_group", children: [rest[twin], child] };
  }
  return rest.length === 1 ? rest[0] : { ...node, children: rest };
}

function parseSentence(body: string): CoursePrereqNode | undefined {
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
  const byProgram = parseByProgram(clauses);
  if (byProgram) return byProgram;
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
