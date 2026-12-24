/** Rewrites what the catalogue says in ways that `prereqClause.ts` would misread. */

import { hideJoints } from "./prereqText.ts";

const CODE = String.raw`[A-Z]{3,4}\s?\d{4,5}`;

/** Sentences that say something else than they mean, as the same course in the other language shows. */
const MISPRINTS: Record<string, string> = {
  // APA 3131, as APA 3531 has it
  "APA 2120, APA 2114 or APA 2315": "APA 2120, (APA 2114 or APA 2315)",
};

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
    /\.?\s*(?:These (?:units|credits) exclude|Ces crédits excluent|This course cannot|Ce cours ne peut pas|The courses .* cannot be combined)\b.*$/i,
    "",
  ],
  [/^(?:No knowledge of \w+ is required|Ce cours n['’]exige pas .*)$/i, ""],
  // The catalogue at times says it all twice: "18 units., Prerequisite: 18 units".
  [/^(.+?)[\s.,/]+(?:Prereq[a-z]+|Préalables?) ?: \1$/, "$1"],
  [/^(?:The courses|Les cours)\s+(?=\()/i, ""],
  [/\s*\/\s*Prerequisite (?:for|to) .*$/i, ""],
  // "NSG 5370.Course for NP students only"
  [/\. ?(?=(?:Course for|Reserved for|Réservé aux) )/i, "; "],
  // "BIL 55 02"
  [/\b([A-Z]{3}) (\d\d) (\d\d)\b/g, "$1 $2$3"],
  [/\b(?:cedits|cédits|crédtis)\b/g, "crédits"],
  [/\b(?:unts|unis)\b/g, "units"],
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
  // "SEG 2105 plus two …", "PHY 5161 plus, as appropriate to the topic offered, at least one of …"
  [/ plus(?:, [^,]+,)? (?=(?:at least one|two|deux|\d+) )/g, " and "],
  // Whoever is in the program does not need it.
  [/(?<!required|requise) for students not ((?:registered|enrolled) in )/, " or $1"],
  [/ pour les étudiants qui ne sont pas (?=inscrits )/, " ou "],
  // The same subject has its code in the other sentences.
  [/\ben physique(?= au niveau)/, "$& (PHY)"],
  [/\ben études féministes et de genre(?= et \d)/, "$& (FEM)"],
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
  [/\bat (?=\d000 level\b)/g, "at the "],
  [/\b(\d000) level (?=or \d000 level\b)/g, "$1 "],
  // "4U ou CPO physique, MAT 1720 ou MAT 1721": the physics and one of the two.
  [
    /^(OAC|4U) (?:or|ou) (4U|CPO) (physics|physique), ([A-Z]{3} \d{4}(?: (?:or|ou) [A-Z]{3} \d{4})*)$/i,
    "$1/$2 $3, ($4)",
  ],
  [/^(MAT \d{4})\/Math\. (?=4U)/, "$1 ou "],
  // "81 crédits et une moyenne de 8.0 incluant A, B"
  [/( et une moyenne [^,]*?) (incluant .+)$/, " $2$1"],
  // "(PHY 1321 or 1331)" and "BUSI 1011 (or BUSI 1004)"
  [/\(([A-Z]{3,4}) (\d{4}) (or|ou) (?=\d{4}\))/g, "($1 $2 $3 $1 "],
  [/\b([A-Z]{4} \d{4}) \(or ([A-Z]{4} \d{4})\)/g, "($1 or $2)"],
];

export function inPlainWords(text: string): string {
  let body = REWRITES.reduce(
    (s, [from, to]) => s.replace(from, to),
    MISPRINTS[text] ?? text,
  ).trim();
  // uOttawa graduate MAT courses list Carleton equivalents: "MAT 3120 (MATH 3001)".
  if (/\bMAT \d{4}/.test(body)) {
    body = body.replaceAll(/\s*\((?:MATH|STAT) \d{4}[^()]*\)/g, "");
  }
  // "(A ou (B, C)" lacks its last parenthesis.
  const open = body.split("(").length - body.split(")").length;
  return markCorequisites(open === 1 ? `${body})` : body);
}

/** Phrases with an "or", "and" or comma of their own. */
const PHRASES = [
  // "at the 1000, 2000 and 3000 levels"
  /\b\d000(?:,? (?:(?:and|et|or|ou) )?\d000\b)+/g,
  // "3000 level or above", "a CGPA of 7.0 ou plus", "B+ or higher"
  /(?:\b(?:\d000[- ]level|\d+(?:\.\d+)?|[A-F])|[A-F][+-]) (?:or|ou|and|et) (?:above|higher|sup[ée]rieur|plus)\b/g,
  // "12 course units in CSI or SDS"
  /\b(?:in|en|cours) [A-Z]{3} (?:or|ou) [A-Z]{3}\b(?! ?\d)/g,
  // "6 units in Visual Arts (ARV), Music (MUS), or Theatre (THE)"
  /\([A-Z]{3}\), [^(),]+ \([A-Z]{3}\),? (?:or|ou) [^(),]+ \([A-Z]{3}\)/g,
  // "a 3rd or 4th year student"
  /\b\dr?[dt]h? or \dt?r?[hd]? year\b/g,
];

const COREQUISITE = String.raw`(?:co-?requisite|concomitant)s?`;
const sameTerm = (text: string) => text.replaceAll(new RegExp(CODE, "g"), "$&~");

/** Marks courses that may be taken in the same term with a "~", for `prereqAtoms.ts`. */
function markCorequisites(text: string): string {
  return (
    text
      // "A or B are corequisite to <this course>"
      .replace(
        new RegExp(String.raw`^(.+) (?:are|is|sont|est) ${COREQUISITE} (?:to|for|à) ${CODE}$`, "i"),
        (all, courses: string) => (/\. /.test(courses) ? all : sameTerm(courses)),
      )
      // "A, B Concomitant: C", "A or corequisite: B"
      .replace(
        new RegExp(String.raw`(?:(\d) )?\b${COREQUISITE} ?: (.+)$`, "i"),
        (_, digit: string | undefined, courses: string) =>
          `${digit ? `${digit}, ` : ""}${sameTerm(courses)}`,
      )
      // "or CEGEP linear algebra with MAT 1341 as corequisite"
      .replace(
        new RegExp(
          String.raw`\b(or|ou) ([^()]+?) (?:with (${CODE}) as|avec le cours) ${COREQUISITE}(?: (${CODE}))?`,
          "i",
        ),
        (_, or: string, other: string, en: string | undefined, fr: string | undefined) =>
          `${or} (${other} and ${en ?? fr}~)`,
      )
  );
}

/** Hides the joints of phrases, once `prereqAtoms.ts` has taken what it reads. */
export function hidePhrases(text: string): string {
  return PHRASES.reduce((s, phrase) => s.replace(phrase, hideJoints), text);
}
