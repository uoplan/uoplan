/**
 * Phrases that are one condition whatever stands around them, such as "6 units among A, B or C".
 * They are read first and stand in the sentence as a made-up course code, so that their own
 * commas and "or" cannot be mistaken for those of the sentence.
 */

import { extractCourseCodes } from "../shared/text.ts";
import { showJoints } from "./prereqText.ts";
import type { CoursePrereqNode } from "./schema.ts";

const CODE = String.raw`[A-Z]{3,4} ?\d{4,5}`;
const COURSES = String.raw`${CODE}(?:(?: ?, ?(?:(?:or|ou) )?| (?:or|ou|and|et) )${CODE})+`;
const UNITS = String.raw`(?:(?:university |course )*(?:units?|credits?)|(?:cr[ée]dits?|unit[ée]s?)(?: de cours)?|courses|stages)`;

type Read = (match: RegExpMatchArray) => CoursePrereqNode;

const course = (code: string): CoursePrereqNode => ({ type: "course", code });
const prose = (text: string): CoursePrereqNode => ({ type: "non_course", text });
const choice = (text: string): CoursePrereqNode => ({
  type: "or_group",
  text,
  children: extractCourseCodes(text).map(course),
});

const ATOMS: Array<[RegExp, Read]> = [
  // "NSG 4530~", as prereqWording.ts marks it
  [
    new RegExp(`${CODE}~`, "g"),
    ([text]) => ({ ...course(extractCourseCodes(text)[0]), sameTerm: true }),
  ],
  // "all compulsory courses with the exception of A and B": the one thing not to take first.
  [
    new RegExp(
      String.raw`[^,;()]*\s(?:with the exception of|à l['’]exception d(?:u|es) cours) ${CODE}(?: (?:and|et) ${CODE})*`,
      "gi",
    ),
    ([text]) => prose(text),
  ],
  // "two third year SEG or CSI courses", "deux cours de troisième année en SEG ou CSI"
  [
    /\b(?:two third year|deux cours de troisième année en) ([A-Z]{3}) (?:or|ou) ([A-Z]{3})(?: courses)?/g,
    ([text, one, two]) => ({
      ...prose(text),
      credits: 6,
      disciplines: [one, two],
      disciplineLevels: [one, two].map((discipline) => ({ discipline, levels: [3000] })),
    }),
  ],
  // Credits to earn in the same term: nothing to have before.
  [
    new RegExp(String.raw`\d+ crédits [^.]*(?:est|sont) concomitants? à ${CODE}`, "g"),
    ([text]) => prose(text),
  ],
  // Whatever it is, it is another course.
  [/\bun cours au choix\b/g, ([text]) => ({ ...prose(text), credits: 3 })],
  // "6 crédits de cours parmi (A, B, C)"
  [
    new RegExp(
      String.raw`\b(\d+) ${UNITS} (?:from|among|parmis?)(?: ?:)? (\(${COURSES}\)|${COURSES})`,
      "g",
    ),
    ([text, number, courses]) => ({
      type: "non_course",
      text,
      // A course is 3 units.
      credits: Number(number) * (/^\d+ (?:courses|stages) /.test(text) ? 3 : 1),
      children: extractCourseCodes(courses).map(course),
    }),
  ],
  // "and one course among A, B, C", "et un parmi A, B ou C"
  [
    new RegExp(
      String.raw`(?<=(?:,|and|et) )(?:un(?: cours)? parmi|one course among|at least one of) (${COURSES})`,
      "g",
    ),
    ([, courses]) => choice(courses),
  ],
  // "CSI 2510/CSI 2610": the same course in two languages or at two levels.
  [new RegExp(String.raw`\b${CODE}(?: ?/ ?${CODE})+`, "g"), ([text]) => choice(text)],
  // "and a CGPA of at least 6.0"
  [
    /(?<=(?:^|,|\b(?:and|or|et|ou)) ?)(?:(?<=\bor )have )?(?:an? |une )?(?:minimum |overall |cumulative )*(?:C?GPA|MPC|moyenne(?: cumulative)?)(?: (?:of|at|least|de|d['’]au|moins|minimale))* \d+(?:\.\d+)?(?: on their last completed \d+ (?:units|credits))?(?=\)?(?:$|[,.;]| (?:and|or|et|ou)\b))/g,
    ([text]) => ({ type: "non_course", text: text.trim(), kind: "standing" }),
  ],
];

const standIn = (index: number) => `ZZZ ${1000 + index}`;

export function takeAtoms(sentence: string): { text: string; atoms: CoursePrereqNode[] } {
  const atoms: CoursePrereqNode[] = [];
  let text = sentence;
  for (const [pattern, read] of ATOMS) {
    text = text.replaceAll(pattern, (...args) => {
      const match = args.filter((a) => typeof a !== "number" && typeof a !== "object");
      return standIn(atoms.push(read(match as unknown as RegExpMatchArray)) - 1);
    });
  }
  return { text, atoms };
}

/** Puts the conditions back in the place of their made-up codes. */
export function putAtomsBack(node: CoursePrereqNode, atoms: CoursePrereqNode[]): CoursePrereqNode {
  const atom = node.code?.startsWith("ZZZ ") && atoms[Number(node.code.slice(4)) - 1000];
  if (atom) return atom;
  const children = node.children?.map((child) => putAtomsBack(child, atoms));
  const text =
    node.text &&
    showJoints(
      node.text.replaceAll(/ZZZ (\d{4})/g, (_, n) => {
        const { text: words, code } = atoms[Number(n) - 1000];
        return words ?? code ?? "";
      }),
    );
  return { ...node, ...(text === undefined ? {} : { text }), ...(children ? { children } : {}) };
}
