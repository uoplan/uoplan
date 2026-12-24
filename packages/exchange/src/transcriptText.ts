/** Finds the courses in the text of a uOttawa transcript, in English or French. */

import { normalizeCode } from "@uoplan/data";
import type { CourseCode, TermId } from "@uoplan/data/schema";
import { termId } from "./terms.ts";
import type { TermMonth } from "./terms.ts";

/** A piece of text and its place on the page, in points from the top left. */
export interface TextItem {
  text: string;
  x: number;
  y: number;
}

export interface TranscriptCourse {
  /** "CSI 2110", or "OPT 1XXX" for credits that stand for any 1000-level course. */
  code: CourseCode;
  term?: TermId;
  /** As printed: "A+", "S", "EIN"… */
  grade?: string;
  /** Credits earned. */
  credits?: number;
  status: "passed" | "failed" | "inProgress" | "transfer";
}

export interface Transcript {
  /** In the order printed. A repeated course is there once per attempt; dropped ones are left out. */
  courses: TranscriptCourse[];
  /** As printed in the latest term: "Honours Bachelor of Science in Computer Science". */
  program?: string;
  /** The fall in which the student's first school year began. */
  startYear?: number;
}

const GRADES: Record<string, TranscriptCourse["status"] | "dropped"> = {
  ...Object.fromEntries(
    ["A+", "A", "A-", "B+", "B", "C+", "C", "D+", "D", "S", "P"].map((g) => [g, "passed"]),
  ),
  ...Object.fromEntries(["E", "F", "EIN", "ABS", "NS", "INC"].map((g) => [g, "failed"])),
  ...Object.fromEntries(["IP", "CTN", "DFR"].map((g) => [g, "inProgress"])),
  ...Object.fromEntries(["CR", "TR", "EQ", "EX"].map((g) => [g, "transfer"])),
  ...Object.fromEntries(["DR", "AUD"].map((g) => [g, "dropped"])),
};

/** Ethics modules everyone must take. They are not in the catalogue and give no credits. */
const NOT_COURSES = new Set(["ITD 1100", "ITD 1500"]);

const SEASONS: Record<string, TermMonth> = {
  winter: 1,
  hiver: 1,
  spring: 5,
  summer: 5,
  printemps: 5,
  ete: 5,
  fall: 9,
  automne: 9,
};
const SEASON = `(${Object.keys(SEASONS).join("|")})(?:/(?:summer|ete))?`;
/** "2022 Fall Term", "Trimestre d'automne 2022", "Start of Transcript 2022 Fall". */
const TERM = new RegExp(
  String.raw`^(?:start of transcript )?(?:trimestre d.\s?|trimestre de l.\s?)?` +
    String.raw`(?:(\d{4}) ${SEASON}|${SEASON} (\d{4}))\b(?: (?:term|trimestre)\b)?`,
);
/** The headings between a term's program and its courses. */
const HEADINGS = /\b(?:course|cours|transfer|transfert|credits?)\b/;
const TRANSFER = /^(?:transfer|transfert|credits? (?:transferes|de transfert))\b/;
const COURSES = /^(?:course|cours)\b/;
const CODE = /^([A-Z]{3,4}) ?(\d{4,5}[A-Z]?|\dXXX)$/i;

const tidy = (text: string): string => text.normalize("NFC").replaceAll(/\s+/g, " ").trim();
/** Lowercase without accents. Keeps the length, so positions match the original's. */
const plain = (text: string): string =>
  text.replaceAll(/[^ -~]/g, (char) => char.normalize("NFD")[0]).toLowerCase();

/** The cells of each line, from left to right. */
function lines(page: TextItem[]): string[][] {
  const rows: TextItem[][] = [];
  const items = page.filter((item) => item.text.trim()).sort((a, b) => a.y - b.y);
  for (const item of items) {
    const row = rows.at(-1);
    // Text of one line may sit a point or two apart.
    if (row && item.y - row[0].y <= 3) row.push(item);
    else rows.push([item]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x).map((item) => tidy(item.text)));
}

/** Reads "ADM | 1100 | Introduction to Business | B+ | 3.00 | B | 240". */
function readCourse(row: string[]): Omit<TranscriptCourse, "term"> | null {
  // The whole line may also be one piece of text.
  const cells = row.length === 1 ? row[0].split(" ") : row;
  const split = CODE.test(cells[0]) ? 1 : 2;
  const code = cells.slice(0, split).join(" ");
  if (!CODE.test(code)) return null;

  const rest = cells.slice(split + 1);
  const creditsAt = rest.findIndex((cell) => /^\d{1,2}\.\d{1,2}$/.test(cell));
  // The grade comes before the credits. What follows is the class average, also a letter.
  const isGrade = (cell: string | undefined) => cell !== undefined && Object.hasOwn(GRADES, cell);
  const grade = creditsAt < 0 ? rest.find(isGrade) : rest.slice(0, creditsAt).findLast(isGrade);
  const credits = creditsAt < 0 ? undefined : Number(rest[creditsAt]);
  const status = grade ? GRADES[grade] : "inProgress";
  if (status === "dropped") return null;
  return {
    code: normalizeCode(code).toUpperCase(),
    ...(grade && { grade }),
    ...(credits !== undefined && { credits }),
    status,
  };
}

export function parseTranscript(pages: TextItem[][]): Transcript {
  const courses: TranscriptCourse[] = [];
  let term: TermId | undefined;
  /** Where we are in a term's block of transferred credits. */
  let transfer: "no" | "starting" | "inside" = "no";
  let program = "";
  let startYear: number | undefined;
  /** The lines between a term's name and its first heading, while reading them. */
  let programLines: string[] | null = null;

  const endProgram = () => {
    if (programLines?.length) program = programLines.join(" ");
    programLines = null;
  };

  for (const row of pages.flatMap(lines)) {
    const text = row.join(" ");
    const folded = plain(text);
    const header = TERM.exec(folded);
    if (header) {
      const year = Number(header[1] ?? header[4]);
      const month = SEASONS[header[2] ?? header[3]];
      term = termId(year, month);
      startYear = Math.min(startYear ?? Infinity, month === 9 ? year : year - 1);
      transfer = "no";
      programLines = [];
    }

    const course = readCourse(row);
    if (course) {
      endProgram();
      if (NOT_COURSES.has(course.code)) continue;
      if (transfer === "starting") transfer = "inside";
      const isTransfer =
        course.code.endsWith("XXX") || (transfer !== "no" && course.status === "inProgress");
      courses.push({
        ...course,
        ...(term && { term }),
        ...(isTransfer && { status: "transfer" as const }),
      });
      continue;
    }

    if (TRANSFER.test(folded)) transfer = "starting";
    // The headings after transferred courses start the term's own.
    else if (transfer === "inside" && COURSES.test(folded)) transfer = "no";
    if (!programLines) continue;
    const from = header?.[0].length ?? 0;
    const heading = HEADINGS.exec(folded.slice(from));
    const line = tidy(text.slice(from, heading ? from + heading.index : undefined));
    if (line) (programLines as string[]).push(line);
    if (heading) endProgram();
  }
  return {
    courses,
    ...(program && { program }),
    ...(startYear !== undefined && { startYear }),
  };
}
