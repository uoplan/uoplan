import { fold } from "@uoplan/data/words";
import { normalizeWhitespace } from "../shared/text.ts";

function words(name: string): string[] {
  return fold(name).match(/[a-z0-9]+/g) ?? [];
}

/**
 * The same for all spellings of a professor's name: the first and last word, without accents
 * or punctuation. "Andréa Vinet" and "Andrea Siebra Vinet" are both "andrea|vinet".
 */
export function matchKey(name: string): string {
  const all = words(name);
  return all.length > 1 ? `${all[0]}|${all.at(-1)}` : (all[0] ?? "");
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
  return name
    .replaceAll(/[Ãã]([©¨ˆ‰])/g, (_, c: string) => MISREAD[c])
    .replace(/\s+x$/i, "")
    .split(/([\s-]+)/)
    .map(fixWord)
    .join("")
    .replaceAll(/\bMc(\p{Ll})/gu, (_, c: string) => `Mc${c.toUpperCase()}`);
}
