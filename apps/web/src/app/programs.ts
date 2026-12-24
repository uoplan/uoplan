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
  "sciences biomedicales": "biomedical science",
  "sciences biopharmaceutiques": "biopharmaceutical science",
  "sciences de l'activite physique": "human kinetics",
  "sciences de l'environnement": "environmental science",
  "sciences des religions": "religious studies",
  "sciences des aliments": "food sciences",
  "sciences de la vie": "life sciences",
  "etudes de l'environnement": "environmental studies",
  "etudes des conflits et droits humains": "conflict studies and human rights",
  "etudes internationales et langues modernes": "international studies and modern languages",
  "etudes feministes et de genre": "feminist and gender studies",
  "etudes autochtones": "indigenous studies",
  "etudes africaines": "african studies",
  "developpement international et mondialisation": "international development and globalization",
  "mathematiques financieres et economie": "financial mathematics and economics",
  "nutrition et dietetique": "nutrition and dietetics",
  "administration publique": "public administration",
  "service social": "social work",
  "histoire de l'art": "art history",
  "ethique et philosophie politique": "ethics and political philosophy",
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
    rest = rest.replaceAll(new RegExp(`\\b${french}\\b`, "g"), english);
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

const FILLERS = new Set(["in", "of", "the", "and", "en", "et", "de", "des", "du", "la", "l", "d"]);

/** Some programs have their French name in the catalogue. */
const SAME: Record<string, string> = {
  specialise: "honours",
  majeure: "major",
  mineure: "minor",
};

/** French names of degrees, and the English ones the catalogue has. */
const BACHELORS = [
  [/ es sciences sociales\b/, "social sciences"],
  [/ es sciences appliquees\b/, "applied science"],
  [/ es sciences\b/, "science"],
  [/ es arts\b/, "arts"],
  [/ en sciences sociales\b/, "social sciences"],
  [/ en sciences de la sante\b/, "health sciences"],
  [/ en commerce\b/, "commerce"],
] as const;

/** "Baccalauréat ès sciences spécialisé en biologie" → "honours bachelor of science in biology" */
function degreeInEnglish(named: string): string {
  const said = plain(named).replaceAll("’", "'");
  if (!said.startsWith("baccalaureat")) return named;
  const isHonours = /\bspecialise\b/.test(said);
  const isJoint = /\bbidisciplinaire\b/.test(said);
  let rest = said.replaceAll(/ (?:specialise|approfondi|bidisciplinaire)\b/g, "");
  for (const [french, english] of BACHELORS) {
    if (french.test(rest)) {
      rest = rest.replace(french, ` of ${english}`);
      break;
    }
  }
  const all = `${isJoint ? "joint " : ""}${isHonours ? "honours " : ""}${rest}`;
  return (inEnglish(all) ?? all).replace("baccalaureat", "bachelor");
}

/** What is left of "Honours Bachelor of Arts" when nothing says in what. */
const isOnlyDegree = (named: string): boolean =>
  /^(?:honours )?(?:bsocsc|basc|bsc|ba|bcom)$/.test(shorten(named).trim());

/**
 * The programs a transcript names: "Honours Bachelor of Science in Biology with Minor in Music".
 * None when the first is not clear, as a minor alone is no degree.
 */
export function matchPrograms(programs: readonly ProgramSummary[], named: string): string[] {
  const significant = (text: string) =>
    new Set(
      // "Juris Doctor (JD)"
      wordsOf(shorten(text.replace(/\s*\([A-Z]+\)$/, "")))
        .filter((word) => !FILLERS.has(word))
        .map((word) => SAME[word] ?? word),
    );
  const parts = degreeInEnglish(named).split(
    /\s(?:with|avec|(?:and|et)(?= (?:major|minor|majeure|mineure)\b))\s/i,
  );
  const hasMajor = parts.some((part) => /^majeure |^major /i.test(part));
  const said = hasMajor ? parts.filter((part) => !isOnlyDegree(part)) : parts;
  const matched = said.map((part) => {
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
