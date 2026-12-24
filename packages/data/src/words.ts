/** Turning course descriptions and searches into the same words. */

const IGNORED = new Set(
  (
    "the and for are with this that from was were will have has had not but you your who all can may its " +
    "their they them which such these those into than then out our one two how any use used using also each " +
    "per via etc other more most some over under between within about upon les des une aux avec pour dans sur " +
    "par que qui est sont cette ces leur leurs ont ainsi cet elle ils elles nous vous ses son sous entre comme " +
    "plus tout tous toute toutes etre avoir aussi chaque afin selon donne"
  ).split(" "),
);

/** Lower case, no accents: "Génie" and "genie" are the same search. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036F]/g, "")
    .toLowerCase();
}

/** The words of a text worth searching for, plurals joined with their singular. */
export function foldWords(text: string): string[] {
  return (fold(text).match(/[a-z0-9]{3,}/g) ?? [])
    .filter((word) => !IGNORED.has(word))
    .map((word) => (word.length > 4 && /[^s]s$/.test(word) ? word.slice(0, -1) : word));
}

/** Packs sorted words by leaving out the letters shared with the word before. */
export function writeWords(words: readonly string[]): string[] {
  return words.map((word, i) => {
    const before = words[i - 1] ?? "";
    let shared = 0;
    while (shared < 35 && shared < word.length && word[shared] === before[shared]) shared++;
    return shared.toString(36) + word.slice(shared);
  });
}

export function readWords(packed: readonly string[]): string[] {
  let before = "";
  return packed.map((entry) => {
    before = before.slice(0, Number.parseInt(entry[0], 36)) + entry.slice(1);
    return before;
  });
}

/** "Zoé O'Brien-Roy" → "zoe-o-brien-roy", as in a professor's address. */
export function slugify(name: string): string {
  return fold(name)
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
}

/** "CSI 2110" → "csi2110", as in a course's address. */
export const courseSlug = (code: string): string => code.replace(" ", "").toLowerCase();
