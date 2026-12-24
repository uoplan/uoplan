/** Course search as you type. */

import type { Course, SchoolData } from "./index.ts";
import type { SearchFile } from "./schema.ts";
import { fold, foldWords, readWords } from "./words.ts";

interface Entry {
  course: Course;
  /** "csi2110" */
  code: string;
  words: string[];
}

export class CourseSearch {
  private readonly entries: Entry[];
  private readonly subjectNames: { code: string; words: string[] }[];

  constructor(data: SchoolData) {
    this.entries = [...data.courses.values()].map((course) => ({
      course,
      code: fold(course.code).replace(" ", ""),
      words: fold(course.title).match(/[a-z0-9]+/g) ?? [],
    }));
    this.subjectNames = data.index.subjects.map((s) => ({
      code: fold(s.code),
      words: fold(`${s.name} ${s.nameFr}`).match(/[a-z0-9]+/g) ?? [],
    }));
  }

  /** Best matches first, and of equal ones the `preferred`. An empty search finds nothing. */
  find(
    query: string,
    accept: (course: Course) => boolean = () => true,
    limit = 50,
    preferred: (course: Course) => boolean = () => false,
  ): Course[] {
    const terms = fold(query).match(/[a-z0-9]+/g) ?? [];
    if (terms.length === 0) return [];
    // "csi 2110", "csi2110" and "2110" all name a course.
    const joined = terms.join("");
    const subjects = new Set(
      this.subjectNames
        .filter((s) => terms.every((t) => s.words.some((w) => w.startsWith(t) && t.length > 2)))
        .map((s) => s.code),
    );
    const found: { course: Course; score: number }[] = [];
    for (const { course, code, words } of this.entries) {
      let score = codeScore(code, joined) || titleScore(words, terms, code);
      if (score === 0 && subjects.has(fold(course.subject))) score = 20;
      if (score === 0 || !accept(course)) continue;
      // Between equal matches, the course more people take comes first.
      if (course.terms.length > 0) score += 4;
      score += Math.min(4, Math.log10(course.students + 1));
      if (/^[5-9]/.test(course.number)) score -= 3;
      if (preferred(course)) score += 5;
      found.push({ course, score });
    }
    return found
      .sort((a, b) => b.score - a.score || (a.course.code < b.course.code ? -1 : 1))
      .slice(0, limit)
      .map((f) => f.course);
  }
}

function codeScore(code: string, typed: string): number {
  if (code === typed) return 100;
  if (code.startsWith(typed)) return 80;
  return /^\d{3,}/.test(typed) && code.replace(/^\D+/, "").startsWith(typed) ? 60 : 0;
}

/** What may stand between "introduction" and what it is about, in both languages. */
const JOINING = new Set(["to", "the", "a", "au", "aux", "la", "le", "les", "l"]);

function titleScore(words: string[], terms: string[], code: string): number {
  let score = 0;
  for (const term of terms) {
    const best = Math.max(
      0,
      ...words.map((w) => (w === term ? 10 : w.startsWith(term) ? 8 : isTypo(w, term) ? 4 : 0)),
      code.startsWith(term) ? 9 : 0,
    );
    if (best === 0) return 0;
    score += best;
  }
  // "Calculus I" is a better answer to "calculus" than a title of ten words, and
  // "Introduction to Psychology" the best one to "psychology".
  const isIntroduction = words[0]?.startsWith("introduc") && !words[0].startsWith(terms[0]);
  const first = isIntroduction ? words.findIndex((w, i) => i > 0 && !JOINING.has(w)) : 0;
  const start = words[first]?.startsWith(terms[0]) ? (isIntroduction ? 8 : 6) : 0;
  return 25 + score / terms.length + start - Math.min(5, words.length - first - terms.length);
}

/** One letter wrong, missing or extra, in a word long enough to be sure. */
export function isTypo(word: string, typed: string): boolean {
  if (typed.length < 5 || Math.abs(word.length - typed.length) > 1 || word[0] !== typed[0]) {
    return false;
  }
  let i = 0;
  while (i < typed.length && word[i] === typed[i]) i++;
  const rest = (a: number, b: number) => word.slice(i + a) === typed.slice(i + b);
  const swapped = word[i] === typed[i + 1] && word[i + 1] === typed[i] && rest(2, 2);
  return rest(1, 1) || rest(1, 0) || rest(0, 1) || swapped;
}

/** Searches the text of the course descriptions. */
export class DescriptionSearch {
  private readonly words: string[];

  constructor(private readonly file: SearchFile) {
    this.words = readWords(file.words);
  }

  /** Codes of the courses that mention the most, and the rarest, of the words. */
  find(query: string, limit = 30): string[] {
    const typed = [...new Set(foldWords(query))];
    const scores = new Map<number, number>();
    for (const term of typed) {
      const hits = new Map<number, number>();
      for (const [i, word] of this.words.entries()) {
        const match =
          word === term ? 1 : word.startsWith(term) ? 0.6 : isTypo(word, term) ? 0.4 : 0;
        if (match === 0) continue;
        const rarity = Math.log(this.file.courses.length / this.file.uses[i].length);
        let at = 0;
        for (const gap of this.file.uses[i]) {
          at += gap;
          hits.set(at, Math.max(hits.get(at) ?? 0, match * rarity));
        }
      }
      for (const [at, score] of hits) scores.set(at, (scores.get(at) ?? 0) + score);
    }
    return [...scores]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, limit)
      .map(([at]) => this.file.courses[at]);
  }
}
