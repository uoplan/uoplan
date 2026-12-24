import type { SchoolId } from "@uoplan/data/school";
import { SCRAPERS } from "./schools/index.ts";
import { readJsonIfPresent, writeJson } from "./shared/json.ts";
import { dataPath } from "./shared/paths.ts";
import type { Term } from "./shared/types.ts";

export function sortTerms(terms: Term[]): Term[] {
  return [...terms].sort((a, b) => a.termId.localeCompare(b.termId));
}

export function findNewTerms(known: Term[], current: Term[]): Term[] {
  const ids = new Set(known.map((term) => term.termId));
  return current.filter((term) => !ids.has(term.termId));
}

export function sameTerms(a: Term[], b: Term[]): boolean {
  const list = (terms: Term[]) => JSON.stringify(sortTerms(terms).map((t) => [t.termId, t.name]));
  return list(a) === list(b);
}

/**
 * Brings `terms.json` up to date and prints the new terms as JSON. The workflow
 * check-new-terms reads that, so nothing else may be printed.
 */
export async function updateTerms(school: SchoolId): Promise<void> {
  const file = dataPath(school, "terms.json");
  const current = await SCRAPERS[school].fetchTerms();
  const known = (await readJsonIfPresent<{ terms: Term[] }>(file))?.terms ?? [];
  if (!sameTerms(known, current)) await writeJson(file, { terms: sortTerms(current) });
  console.log(JSON.stringify(findNewTerms(known, current)));
}
