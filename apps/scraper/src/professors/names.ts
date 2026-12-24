import { fold } from "@uoplan/data/words";
import { normalizeWhitespace } from "../shared/text.ts";

/** "St-Amant", "Saint-Amant" and "St Amant" are one word. */
export function words(name: string): string[] {
  const plain = fold(name).replaceAll(/\b(?:saint|st)(e?)[\s.-]+(?=[a-z])/g, "st$1");
  return plain.match(/[a-z0-9]+/g) ?? [];
}

/**
 * The same for all spellings of a professor's name: the first and last word, without accents
 * or punctuation. "Andréa Vinet" and "Andrea Siebra Vinet" are both "andrea|vinet".
 */
export function matchKey(name: string): string {
  const all = words(name);
  return all.length > 1 ? `${all[0]}|${all.at(-1)}` : (all[0] ?? "");
}

/**
 * The first name when it is a double one: "jeanpierre" for "Jean-Pierre Couture" and "Jean
 * Pierre Couture", who is not Jean-François Couture. "" for any other name.
 */
export function doubleFirstName(name: string): string {
  const [first, second, ...rest] = words(name);
  if (rest.length === 0) return "";
  const hyphenated = fold(name).trim().startsWith(`${first}-`);
  const usual = /^(?:jean|marie)$/.test(first) && second.length > 2 && !PARTICLES.has(second);
  // "Philippe" and "Phillippe" are the same.
  return hyphenated || usual ? (first + second).replaceAll(/(.)\1/g, "$1") : "";
}

/** Without points and commas around it: ".Klempan," → "Klempan". */
export function trimName(name: string): string {
  return normalizeWhitespace(name)
    .replaceAll(/^[.,]+|[.,]+$/g, "")
    .trim();
}

/** The spelling that says most: more words, then more accents, then more letters. */
export function fullestName(names: Iterable<string>): string {
  const score = (name: string) => [
    words(name).length,
    name.normalize("NFD").match(/[\u0300-\u036F]/g)?.length ?? 0,
    name.length,
  ];
  const [best = ""] = [...names]
    .map(trimName)
    .filter(Boolean)
    .sort((a, b) => {
      const [x, y] = [score(a), score(b)];
      const i = x.findIndex((value, at) => value !== y[at]);
      return i < 0 ? a.localeCompare(b, "en") : y[i] - x[i];
    });
  return best;
}

const PARTICLES = new Set(
  "al bin da das de del della den der des di do dos du el la le van von y".split(" "),
);
/** Names in capitals. Any other two capitals may be initials. */
const SHORT_NAMES = new Set(["ED", "HU", "LI", "NG", "OH", "XU", "YU"]);
const NOT_NAMES = /^(?:III?|IV|TBD|XXX)$/;
/** Accented letters that were read in the wrong encoding: "Ã©" is "é". */
const MISREAD: Record<string, string> = { "©": "é", "¨": "è", ˆ: "È", "‰": "É" };
const ACCENTS: Record<string, string> = {
  acute: "\u0301",
  grave: "\u0300",
  circ: "\u0302",
  uml: "\u0308",
  cedil: "\u0327",
};

/** "Andreacute Vellino" was "Andr&eacute; Vellino". Real names can look like that too. */
export function readEntities(name: string): string {
  return name
    .replaceAll(
      /([aceiou])(acute|grave|circ|uml|cedil)/gi,
      (_, letter: string, accent: string) => letter + ACCENTS[accent.toLowerCase()],
    )
    .normalize("NFC");
}

/** "Geneviãve" is "Geneviève" if that is a word in another name, and no other word fits. */
export function readAccents(name: string, known: ReadonlySet<string>): string {
  return name.replaceAll(/\p{L}*[ãÃ]\p{L}*/gu, (word) => {
    if (known.has(word.replaceAll(/[ãÃ]/g, "a"))) return word;
    const found = ["é", "è", "ê", "ë", "î", "ï", "ô", "û", "ç"]
      .map((letter) => word.replaceAll(/[ãÃ]/g, letter))
      .filter((option) => known.has(option));
    return found.length === 1 ? found[0] : word;
  });
}

/** "Jones, Cait" → "Cait Jones" */
export const lastNameLast = (name: string): string => name.replace(/^([^,]+),\s*([^,]+)$/, "$2 $1");

/** Leaves out what was typed twice, and spaces around hyphens. */
export function repairName(name: string): string {
  return (
    name
      .replaceAll(/\s*-\s+|\s+-/g, "-")
      // "Andrew Andrew Darnel", but Karim Karim has two names.
      .replace(/^(\S+)\s+\1\s+(?=\S)/, "$1 ")
      // "Claude Quevillon Lacasse Quevillon-Lacasse"
      .replace(/(\S+) (\S+) \1-\2$/, "$1-$2")
  );
}

function fixWord(word: string, index: number): string {
  if (!/^\p{L}{2,}$/u.test(word)) return word;
  if (word === word.toUpperCase()) {
    if (NOT_NAMES.test(word) || (word.length < 3 && !SHORT_NAMES.has(word))) return word;
  } else if (word !== word.toLowerCase() || (index > 0 && PARTICLES.has(word))) {
    return word;
  }
  return word[0].toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * The name as the site shows it: "DINGKE TANG" and "David Mcdonald x" become "Dingke Tang"
 * and "David McDonald". Words with both small letters and capitals stay as they are.
 */
export function formatName(name: string): string {
  return (
    name
      .replaceAll(/[Ãã]([©¨ˆ‰])/g, (_, c: string) => MISREAD[c])
      .replace(/\s+x$/i, "")
      .replace(/^(?:professor|prof\.|dr\.)\s+/i, "")
      .replaceAll(/\s*\(\w?\)/g, "")
      // "Rachel Kozlowski Kozlowski"
      .replace(/(\s)(\S+)\s+\2$/i, "$1$2")
      .replace(/^(\S+\s.*?)\s+\1$/i, "$1")
      .split(/([\s-]+)/)
      .map(fixWord)
      .join("")
      .replaceAll(/\bMc(\p{Ll})/gu, (_, c: string) => `Mc${c.toUpperCase()}`)
  );
}
