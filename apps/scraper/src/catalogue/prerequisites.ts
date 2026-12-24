/**
 * Reads the prerequisites of a course. `prereqSentence.ts` finds the sentence, `prereqWording.ts`
 * puts it in plainer words, this file cuts it into clauses, and `prereqClause.ts` reads those.
 */

import type { CoursePrereqNode } from "./schema.ts";
import { putAtomsBack, takeAtoms } from "./prereqAtoms.ts";
import { annotateNonCourseKinds } from "./prereqNonCourse.ts";
import { parsePrereqClause } from "./prereqClause.ts";
import { splitTopLevel } from "./prereqText.ts";
import { hidePhrases, inPlainWords } from "./prereqWording.ts";

export { classifyNonCourse, parseLevelsFromClause } from "./prereqNonCourse.ts";
export { extractPrereqSentence } from "./prereqSentence.ts";
export { extractDisciplines, parseCreditRequirement } from "./prereqText.ts";

/** "GNG 1103 for chemical engineering; SEG 2900 for software engineering": one of them. */
function parseByProgram(clauses: string[]): CoursePrereqNode | undefined {
  const courses = clauses.map((c) => c.match(/^([A-Z]{3} \d{4}) (?:for|pour) (?!.*\d{4})/)?.[1]);
  if (clauses.length < 2 || courses.includes(undefined)) return undefined;
  return { type: "or_group", children: courses.map((code) => ({ type: "course", code })) };
}

export function parseCoursePrerequisites(text: string): CoursePrereqNode | undefined {
  const { text: body, atoms } = takeAtoms(inPlainWords(text));
  const node = parseSentence(hidePhrases(body));
  return node && oneLanguage(annotateNonCourseKinds(putAtomsBack(node, atoms)));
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

/** A semicolon or the end of a sentence, but not the period in "7.5", "B.Com" or "equivalent. or". */
const CLAUSE_END = /;|(?<![\d ][A-Z]|\.[A-Z]|Mus)(?<!\d)\.(?!\d)(?!\s+or\s)(?!\s*(?!ZZZ)[A-Z])/i;

function parseSentence(body: string): CoursePrereqNode | undefined {
  if (!body) return undefined;
  if (/^\(?(?:sugg[^)]*\)|recommen|recommand|it is (?:strongly )?recommended\b)/i.test(body)) {
    return { type: "non_course", text: body, kind: "recommended" };
  }

  // "… (or permission of the instructor)" stands beside all of the sentence.
  const [, before, or, beside] =
    body.match(/^(.+?),? \((?:(or|ou) |(?=additional |des préalables ))([^()]+)\)$/i) ?? [];
  if (before) return groupOf(or ? "or_group" : "and_group", [before, beside]);

  // "A, B or for honors mathematics students: A, C"
  const byStudent = splitTopLevel(body, /,? (?:or|ou) (?=(?:for|pour) [^,;:()]+:)/);
  if (byStudent.length > 1) {
    return groupOf(
      "or_group",
      byStudent.map((part) => part.replace(/^(?:for|pour) [^:]+: /, "")),
    );
  }

  const clauses = splitTopLevel(body, CLAUSE_END).filter((clause) => /[a-z]/i.test(clause));
  const byProgram = parseByProgram(clauses);
  if (byProgram) return byProgram;
  // "Reserved for students in a B.Com …; in minors when the course is required; or 4th year …"
  const isReserved = /reserved|réservé/i.test(clauses[0]);
  const isAlternative = (clause: string) =>
    /^(?:or|ou) /i.test(clause) || (isReserved && /^(?:in|to|aux?) /.test(clause));
  const last = clauses.length - 1;
  if (last > 0 && isAlternative(clauses[last])) {
    const other = clauses[last].replace(/^(?:or|ou) /i, "");
    return groupOf("or_group", [clauses.slice(0, last).join("; "), other]);
  }
  if (clauses.length > 1) return groupOf("and_group", clauses);
  return clauses.length === 1 ? parsePrereqClause(clauses[0]) : undefined;
}

function groupOf(type: "and_group" | "or_group", parts: string[]): CoursePrereqNode | undefined {
  const children = parts.flatMap((part) => parseSentence(part) ?? []);
  return children.length > 1 ? { type, children } : children[0];
}
