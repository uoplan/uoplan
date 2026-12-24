/** Names of programs, and finding one by its name. */

import type { ProgramSummary } from "@uoplan/data/schema";
import { fold } from "@uoplan/data/words";

/** The catalogue's title without the credits some have at the end. */
export const programTitle = (title: string): string =>
  title.replace(/\s*\(\d+(?:\.\d+)? credits?\)$/i, "");

/** "Honours BSc Computer Science", "Computer Science B.C.S. Honours" → "Computer Science" */
export const shortTitle = (title: string): string =>
  programTitle(title)
    .replace(BEFORE_SUBJECT, "")
    .replace(/(?<=\S) (?:B\.|Bachelor of ).*$/, "");

/** "Joint Honours", "Major in", "BSc", "Bachelor of Science in", or several of these. */
const BEFORE_SUBJECT =
  /^(?:Joint )?(?:Honours |(?:Major|Minor) in )?(?:B[A-Z][A-Za-z]* (?:in )?|Bachelor of (?:(?:[A-Z]\w+ ){1,3}in )?)?(?=[A-Z])/;

const DEGREES = [
  ["bsocsc", "bachelor of social sciences"],
  ["basc", "bachelor of applied science"],
  ["bsc", "bachelor of science"],
  ["ba", "bachelor of arts"],
  ["beng", "bachelor of engineering"],
  ["bcom", "bachelor of commerce"],
] as const;

const wordsOf = (text: string): string[] => text.split(/[^a-z0-9]+/).filter(Boolean);
const plain = (text: string): string => fold(text).replaceAll(".", "");

const shorten = (text: string): string =>
  DEGREES.reduce((all, [short, long]) => all.replaceAll(long, short), plain(text));

const lengthen = (text: string): string =>
  DEGREES.reduce(
    (all, [short, long]) => all.replaceAll(new RegExp(`\\b${short}\\b`, "g"), long),
    plain(text),
  );

/** Programs with a word starting with each word typed, the likeliest first. */
export function findPrograms(
  programs: readonly ProgramSummary[],
  query: string,
  { minors, limit = 8 }: { minors: boolean; limit?: number },
): ProgramSummary[] {
  const typed = wordsOf(plain(query));
  if (typed.length === 0) return [];
  const kinds = minors ? ["minor", "other", "degree"] : ["degree", "other", "minor"];
  const isIn = (words: string[]) =>
    typed.every((part) => words.some((word) => word.startsWith(part)));
  const rank = ({ title, level, kind }: ProgramSummary) =>
    // "comp sci" is in "BASc Computer Engineering" only with the degree written out.
    (isIn(wordsOf(plain(title))) ? 0 : 6) + (level === "graduate" ? 3 : 0) + kinds.indexOf(kind);
  // Some are listed by two departments.
  const seen = new Set<string>();
  return programs
    .filter(({ title }) => isIn([...wordsOf(shorten(title)), ...wordsOf(lengthen(title))]))
    .sort((a, b) => rank(a) - rank(b) || a.title.length - b.title.length)
    .filter(({ title, file }) => {
      const key = title + file;
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, limit);
}

const FILLERS = new Set(["in", "of", "the", "and", "en", "et"]);

/** The programs a transcript names: "Honours Bachelor of Science in Biology with Minor in Music". */
export function matchPrograms(programs: readonly ProgramSummary[], named: string): string[] {
  const significant = (text: string) =>
    new Set(wordsOf(shorten(text)).filter((word) => !FILLERS.has(word)));
  return named.split(/\s(?:with|avec|and(?= (?:Major|Minor)))\s/).flatMap((part) => {
    const wanted = significant(part);
    const scored = programs.map(({ slug, title }) => {
      const words = significant(title);
      const shared = [...words].filter((word) => wanted.has(word)).length;
      return { slug, score: (2 * shared) / (words.size + wanted.size) };
    });
    const best = scored.reduce((a, b) => (b.score > a.score ? b : a), { slug: "", score: 0 });
    return best.score >= 0.85 ? [best.slug] : [];
  });
}
