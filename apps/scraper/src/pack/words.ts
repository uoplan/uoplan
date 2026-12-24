/** The index for searching inside course descriptions. */

import type { SearchFile } from "@uoplan/data/schema";
import { foldWords, writeWords } from "@uoplan/data/words";

/** Words in more courses than this ("student", "study") do not narrow anything. */
const TOO_COMMON = 250;

export function packSearch(courses: { code: string; text: string }[]): SearchFile {
  const uses = new Map<string, number[]>();
  const described = courses.filter((c) => c.text);
  for (const [i, course] of described.entries()) {
    for (const word of new Set(foldWords(course.text))) {
      const list = uses.get(word);
      if (list) list.push(i);
      else uses.set(word, [i]);
    }
  }
  const words = [...uses.keys()].filter((w) => uses.get(w)!.length <= TOO_COMMON).sort();
  return {
    courses: described.map((c) => c.code),
    words: writeWords(words),
    uses: words.map((w) => uses.get(w)!.map((at, i, all) => at - (all[i - 1] ?? 0))),
  };
}
