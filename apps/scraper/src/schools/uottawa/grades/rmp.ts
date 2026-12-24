import { doubleFirstName } from "../../../professors/names.ts";
import { readJsonIfPresent } from "../../../shared/json.ts";
import { dataPath } from "../../../shared/paths.ts";

interface RmpProfessor {
  legacyId: number;
  name: string;
}

interface ResolvedProfessor {
  name: string;
  legacyId?: number;
}

export type ProfessorResolver = (feedbackName: string) => ResolvedProfessor;

/** Accent-insensitive, punctuation-insensitive name key. */
export function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, " ")
    .trim();
}

function fuzzyKey(normalized: string): string | null {
  const tokens = normalized.split(" ");
  if (tokens.length < 2 || tokens[0] === "") return null;
  return `${tokens[0]}|${tokens[tokens.length - 1]}`;
}

/**
 * Finds a professor of the surveys on RateMyProfessors: by the whole name, or by the first
 * and last word of it if only one professor there has those ("Andrew James Henry Forward" is
 * "Andrew Forward"). Others keep the name they have.
 */
export function createProfessorResolver(professors: RmpProfessor[]): ProfessorResolver {
  const exact = new Map<string, RmpProfessor>();
  // value === null marks an ambiguous (first, last) pair to be skipped.
  const fuzzy = new Map<string, RmpProfessor | null>();

  for (const prof of professors) {
    if (!prof?.name || typeof prof.legacyId !== "number") continue;
    const normalized = normalizeName(prof.name);
    if (!normalized) continue;

    if (!exact.has(normalized)) exact.set(normalized, prof);

    const key = fuzzyKey(normalized);
    if (!key) continue;
    if (!fuzzy.has(key)) {
      fuzzy.set(key, prof);
    } else {
      const current = fuzzy.get(key);
      if (current && current.legacyId !== prof.legacyId) fuzzy.set(key, null);
    }
  }

  return (feedbackName: string): ResolvedProfessor => {
    const normalized = normalizeName(feedbackName);
    const exactMatch = exact.get(normalized);
    if (exactMatch) {
      return { name: exactMatch.name, legacyId: exactMatch.legacyId };
    }
    const key = fuzzyKey(normalized);
    const fuzzyMatch = key ? fuzzy.get(key) : undefined;
    // Jean-Marc Renaud is not Jean-François Renaud.
    const [a, b] = [feedbackName, fuzzyMatch?.name ?? ""].map(doubleFirstName);
    if (fuzzyMatch && (!a || !b || a.startsWith(b) || b.startsWith(a))) {
      return { name: fuzzyMatch.name, legacyId: fuzzyMatch.legacyId };
    }
    return { name: feedbackName.trim() };
  };
}

export async function buildProfessorResolver(): Promise<ProfessorResolver> {
  const file = dataPath("uottawa", "ratemyprofessors.json");
  const data = await readJsonIfPresent<{ professors: RmpProfessor[] }>(file);
  return createProfessorResolver(data?.professors ?? []);
}
