/** Takes out of a Carleton prerequisite what is no condition, and cuts it into sentences. */

import { normalizeWhitespace } from "../../../shared/text.ts";
import { anyCase } from "./anyCase.ts";

const CODE = String.raw`[A-Z]{3,4}\s?\d{4}`;

// Prerequisites are courses passed, so minimum grades are left out. An *average* over courses is
// a condition of its own and stays.
const LETTER = String.raw`(?<![A-Za-z.])[A-F](?:\s?[+-]+|(?!\s?[+-]|[A-Za-z]|\.\w))`;
const BETTER = String.raw`(?:\s*(?:/|(?:or\s+)+)(?:higher|better|above)\b)?`;
const A = anyCase(String.raw`(?:an?\s+)?`);
const MINIMUM = anyCase(String.raw`(?:(?:minimum|overall|final|letter)\s+)`);
const GRADE = [
  String.raw`${A}${MINIMUM}*[Gg]rades?\s+(?:of\s+)?(?:at\s+least\s+)?${A}${LETTER}`,
  String.raw`${A}${MINIMUM}(?:of\s+)?${A}${LETTER}`,
  String.raw`(?<=with\s)${A}${LETTER}(?:\s+grade)?`,
].join("|");
const GRADE_PHRASE = new RegExp(
  String.raw`(,?\s*)(?:\b(?:all|each|both)\s+)?(?:\bwith\s+)?(?<!average\s)(?:${GRADE})(?!\s+(?:or \w+ )?average)${BETTER}` +
    String.raw`(\s+in\s+(?=\(*(?:one of|(?:(?:either|both)\s+)?${CODE})))?` +
    String.raw`(?:\s+(?:in\s+)?(?:each|either|both|all)\b(?:\s+courses?\b)?)?`,
  "g",
);
const PER_COURSE_GRADE = /\((?:with )?an? grade of[^()]* is required[^()]*\)/gi;

/** Only the course list matters here: the site has no place to say "at the same time" yet. */
const CONCURRENT: [RegExp, string][] = [
  [/[^.;]*\bmay not be taken concurrently\b[^.;]*/gi, ""],
  [/(?:^|(?<=[.)]\s?))\(?(?:This course )?may be taken concurrently with [^.()]*[.)]*/gi, ""],
  [/(?<=\. )[A-Z]{3,4} \d{4} (?:may|can) be taken concurrently with [^.]*\./g, ""],
  [/(?<=\. )\([^()]*may be taken concurrently\)/gi, ""],
  [
    /,?\s*which may be taken concurrently(?: with [^.;,]*?)? or may be waived by ([^.;,]*)/gi,
    " (or $1)",
  ],
  [/\([^()]*\b(?:may|can|must) be taken (?:concurrently|previously)[^();]*\)?/gi, ""],
  [
    /,?\s*(?:which|either of which)?\s*(?:may|can) be taken concurrently with \S+ \d{4}(?:\/\S+ \d{4})?/gi,
    "",
  ],
  [/,?\s*(?:which )?(?:may|can) be taken concurrently/gi, ""],
  [
    /\s*\((?:or )?(?:concurrent(?:ly)?|co-?req(?:uisite)?|allowed concurrently|or concurrent [^()]*)\s*\)/gi,
    "",
  ],
  [/,?\s*(?:either )?(?:previously|prior) or concurrently/gi, ""],
  [/(?:prior )?completion of,? or concurrent (?:registration|enrol+ment) in,?/gi, ""],
  [/,?\s+and concurrent (?:registration|enrol+ment) in (?=[A-Z]{3,4} ?\d{4})/gi, ", and "],
  [/\bconcurrent (?:registration|enrol+ment) in (?=[A-Z]{3,4} ?\d{4})/gi, ""],
];

const REWRITES: [RegExp, string][] = [
  [/[’‘]/g, "'"],
  [/[–—]/g, "-"],
  // The Greek question mark, which looks like a semicolon.
  [/\u037E/g, ";"],
  [/\b([A-Z]{3,4}) \1 (?=\d{4})/g, "$1 "],
  [/\s*\[\d\.\d\s?\]/g, ""],
  [/\s*\(no longer offered\)/gi, ""],
  [/\((?:formerly|previously) ([^(),]*)[^()]*\)/gi, "(or $1)"],
  // "(PHYS 1007 and PHYS 1008 are also acceptable provided a minimum average grade of B- is …)"
  [
    /,?\s*\(([^()]*?) (?:is|are) also acceptable provided ([^()]*?)(?: is presented)?\)/gi,
    ", or ($1 and $2)",
  ],
  [/\band\/or\b/gi, "or"],
  [/; (?=for students in )/gi, ". "],
  // "…, and either A, or both B and C": the comma would end the "either".
  [
    /\beither (?!\S*\))([^,;.]*), or (?=both\b|registration\b|[A-Z]{3,4} ?\d{4})/gi,
    "either $1 or ",
  ],
  // Nobody is in two programs at once.
  [/\b(standing for [^,;()]{1,30} students) and \S+ standing (?=for )/gi, "$1 or "],
  // The calendar forgot the full stop.
  [/(?<=[a-z]) (?=This course\b)/g, ". "],
  [/,?\s+alternatively,?\s/gi, ", or "],
  [/,?\s+(?:in addition to|as well as|along with|together with)\s/gi, ", and "],
  [/\boverall and major\b/gi, "overall/major"],
];

export function cleanText(text: string): string {
  const label = /^\s*(?:Pre-?requisites?|Prerequisite\(s\))\s*:\s*/i;
  let result = normalizeWhitespace(text).replace(label, "");
  for (const [pattern, by] of [...REWRITES, ...CONCURRENT]) result = result.replaceAll(pattern, by);
  return result.trim();
}

/** "COMP 2401 with a minimum grade of C-" → "COMP 2401". */
export function withoutGrades(sentence: string): string {
  return sentence
    .replaceAll(PER_COURSE_GRADE, "")
    .replaceAll(GRADE_PHRASE, (_, before: string, inCourse?: string) =>
      inCourse || !before.trim() ? before : "",
    )
    .replaceAll(/\(\s*(?:with|in|each|all|\s)*\)/gi, "")
    .replaceAll(/\s+/g, " ")
    .trim();
}

/** "B.", "Hons." and "B.Sc." end no sentence, unless a new one clearly begins. */
const ABBREVIATION =
  /(?:^|[\s(,])(?:[A-Za-z]|Hons?|BHum|Sc|Cog|Econ|Com|Mus|Acc|Eng|Math|e\.g|Dr|St|\w+\.[\w.]*[A-Za-z])$/;
const OPENING =
  /^\s*\(?\[?(?:Note|Restricted|(?:Not )?Open to|Major CGPA|This course|These courses|Students?|Permission of|Recommended|No credit|Certain|Prior|Additional|Normally)\b/;

export function sentences(text: string): string[] {
  const result: string[] = [];
  let start = 0;
  for (const { index } of text.matchAll(/\.(?=\s|$|\)|[A-Z][a-z]{3})/g)) {
    const before = text.slice(start, index);
    const after = text.slice(index + 1);
    const opens = before.split("(").length > before.split(")").length;
    // "with a B." ends one; "a B.Econ. program" does not.
    const isGrade = /\b(?:grade of|a) [A-F]$/.test(before) && !/^\w/.test(after);
    const isEnd = !ABBREVIATION.test(before) || isGrade;
    // "1. BUSI 1401": a number in a list. A bracket nobody closed must not hide the next sentence.
    if (/^\s*(?:or )?[1-9]$/.test(before) || (opens && /^[^(]*\)/.test(after))) continue;
    if (!isEnd && !OPENING.test(after)) continue;
    result.push(before);
    start = index + 1;
  }
  result.push(text.slice(start));
  return result
    .map((s) => s.replace(/^[\s.)\]]+/, "").replace(/[\s.;,]+$/, ""))
    .map((s) => s.replace(/^\[([^[\]]*)\]?$/, "$1").replace(/^\(([^()]*)\)?$/, "$1"))
    .map((s) => s.replace(/[\s.;,]+$/, ""))
    .filter((s) => /\w/.test(s));
}
