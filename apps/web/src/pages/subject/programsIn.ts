import type { ProgramSummary, Subject } from "@uoplan/data/schema";
import { fold } from "@uoplan/data/words";

/** "Minor in Computer Science" has " computer science " in it. */
const words = (text: string): string =>
  ` ${fold(text)
    .replaceAll(/[^a-z0-9]+/g, " ")
    .trim()} `;

/**
 * The undergraduate programs named after one of these subjects. The catalogue
 * does not say which faculty gives a program, but its title usually does. Of
 * several subjects in a title the longest counts: "Political Science" is not
 * "Science".
 */
export function programsIn(
  programs: readonly ProgramSummary[],
  all: readonly Subject[],
  subjects: readonly Subject[],
): ProgramSummary[] {
  const names = all
    .map((subject) => ({ name: words(subject.name), mine: subjects.includes(subject) }))
    .toSorted((a, b) => b.name.length - a.name.length);
  return programs.filter((program) => {
    if (program.level !== "undergraduate") return false;
    const title = words(program.title);
    const longest = names.find(({ name }) => title.includes(name))?.name;
    return names.some(({ name, mine }) => mine && name === longest);
  });
}
