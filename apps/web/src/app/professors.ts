/** Finding a professor from an address. */

import type { Person, ProfessorRef, ProfessorRow } from "@uoplan/data/schema";
import { fold, slugify } from "@uoplan/data/words";

export const professorSlug = (row: ProfessorRow): string => row[8] ?? slugify(row[0]);

/** The same for someone named in a course's own file. */
export const personSlug = ([name, , slug]: Person): string => slug ?? slugify(name);

/** "samuel-j-okafor" → "samuel okafor" */
function firstAndLast(slug: string): string {
  const parts = slug.split("-");
  return `${parts[0]} ${parts.at(-1)}`;
}

/**
 * The professor an address means. Old addresses may hold another spelling of the
 * name, the name itself, or the number of their RateMyProfessors page.
 */
export function findProfessor(
  professors: readonly ProfessorRow[],
  address: string,
): ProfessorRef | undefined {
  const slug = slugify(address);
  if (!slug) return undefined;
  const tests: ((row: ProfessorRow) => boolean | undefined)[] = [
    (row) => professorSlug(row) === slug,
    (row) => row[6]?.some((alias) => slugify(alias) === slug),
    (row) => row[7]?.includes(Number(slug)),
    (row) => firstAndLast(professorSlug(row)) === firstAndLast(slug),
  ];
  for (const test of tests) {
    const at = professors.findIndex((row) => test(row));
    if (at >= 0) return at;
  }
  return undefined;
}

/** Everyone with a name in which each typed word starts a word, best known first. */
export function searchProfessors(
  professors: readonly ProfessorRow[],
  typed: string,
): ProfessorRow[] {
  const terms = fold(typed).match(/[a-z]+/g) ?? [];
  if (terms.length === 0) return [];
  const score = ([, , ratings, , students]: ProfessorRow) => ratings * 20 + students;
  return professors
    .filter((row) => {
      const words = fold([row[0], ...(row[6] ?? [])].join(" ")).split(/[^a-z]+/);
      return terms.every((term) => words.some((word) => word.startsWith(term)));
    })
    .sort((a, b) => score(b) - score(a));
}
