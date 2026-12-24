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

/** The catalogues name programs in English, also for those who search or study in French. */
const SUBJECTS = Object.entries({
  "sciences infirmieres": "nursing",
  "science politique": "political science",
  "sciences politiques": "political science",
  "sciences sociales": "social sciences",
  "sciences de la sante": "health sciences",
  "relations internationales": "international",
  "ressources humaines": "human resource",
  "travail social": "social work",
  "genie informatique": "computer engineering",
  "genie logiciel": "software engineering",
  "genie civil": "civil engineering",
  "genie electrique": "electrical engineering",
  "genie mecanique": "mechanical engineering",
  "genie chimique": "chemical engineering",
  informatique: "computer science",
  mathematiques: "mathematics",
  statistique: "statistics",
  genie: "engineering",
  physique: "physics",
  chimie: "chemistry",
  biochimie: "biochemistry",
  biologie: "biology",
  biomedicales: "biomedical",
  psychologie: "psychology",
  sociologie: "sociology",
  criminologie: "criminology",
  anthropologie: "anthropology",
  linguistique: "linguistics",
  philosophie: "philosophy",
  histoire: "history",
  geographie: "geography",
  geologie: "geology",
  economie: "economics",
  "science economique": "economics",
  comptabilite: "accounting",
  finances: "finance",
  gestion: "management",
  commerce: "commerce",
  droit: "law",
  education: "education",
  musique: "music",
  theatre: "theatre",
  "arts visuels": "visual arts",
  journalisme: "journalism",
  communication: "communication",
  traduction: "translation",
  nutrition: "nutrition",
  environnement: "environment",
  environnementales: "environmental",
  mineure: "minor",
  majeure: "major",
  specialisee: "honours",
}).toSorted(([a], [b]) => b.length - a.length);

/** "informati" and "Génie logiciel" in English. Null when nothing in it is known. */
function inEnglish(text: string): string | null {
  const said = plain(text).trim();
  const begun = said.length >= 4 && SUBJECTS.find(([french]) => french.startsWith(said));
  if (begun) return begun[1];
  let rest = said;
  for (const [french, english] of SUBJECTS) {
    rest = rest.replace(new RegExp(`\\b${french}\\b`), english);
  }
  return rest === said ? null : rest;
}

/** Programs with a word starting with each word typed, the likeliest first. */
export function findPrograms(
  programs: readonly ProgramSummary[],
  query: string,
  how: { minors: boolean; limit?: number },
): ProgramSummary[] {
  const found = search(programs, query, how);
  const english = found.length === 0 && inEnglish(query);
  return english ? search(programs, english, how) : found;
}

function search(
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

/**
 * The programs a transcript names: "Honours Bachelor of Science in Biology with Minor in Music".
 * None when the first is not clear, as a minor alone is no degree.
 */
export function matchPrograms(programs: readonly ProgramSummary[], named: string): string[] {
  const significant = (text: string) =>
    new Set(
      // "Juris Doctor (JD)"
      wordsOf(shorten(text.replace(/\s*\([A-Z]+\)$/, ""))).filter((word) => !FILLERS.has(word)),
    );
  const matched = named.split(/\s(?:with|avec|and(?= (?:Major|Minor)))\s/).map((part) => {
    const wanted = significant(part);
    const scored = programs.map(({ slug, title }) => {
      const words = significant(title);
      const shared = [...words].filter((word) => wanted.has(word)).length;
      return { slug, score: (2 * shared) / (words.size + wanted.size) };
    });
    const best = scored.reduce((a, b) => (b.score > a.score ? b : a), { slug: "", score: 0 });
    return best.score >= 0.85 ? best.slug : undefined;
  });
  return matched[0] ? matched.filter((slug) => slug !== undefined) : [];
}
