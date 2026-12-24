/**
 * The list of professors, one entry per person. The same person is spelled in different ways
 * by the timetable, the grades, the surveys and RateMyProfessors, and can be on
 * RateMyProfessors more than once.
 */

import { slugify } from "@uoplan/data/words";
import { formatName, fullestName, matchKey, trimName } from "./names.ts";

export interface NamedInput {
  name: string;
  /** The number on RateMyProfessors. */
  legacyId?: number;
  rating?: number | null;
  numRatings?: number;
}

/** From `professors.overrides.json`, for when the names alone say it wrong. */
export interface Overrides {
  /** Lists of keys (see `matchKey`) that are one person. */
  merge?: string[][];
  /**
   * Keys that are several people. Each list of numbers becomes a person of its own, and the
   * rest stays with the first.
   */
  split?: { key: string; groups: number[][] }[];
}

export interface RegistryInputs {
  rmp: NamedInput[];
  grades: NamedInput[];
  schedules: string[];
  feedback: string[];
  overrides?: Overrides;
}

export interface ProfessorRegistryEntry {
  slug: string;
  name: string;
  legacyIds: number[];
  rating?: number;
  numRatings?: number;
  /** Every other way the name is written. */
  aliases: string[];
}

type Spelling = NamedInput & { reviewed: boolean };

/** Nobody is called "Staff". */
function keyOf(name: string): string {
  const key = matchKey(name);
  return key === "staff" ? "" : key;
}

function combineReviews(people: Spelling[]): Pick<ProfessorRegistryEntry, "rating" | "numRatings"> {
  let total = 0;
  let weighted = 0;
  for (const { reviewed, rating, numRatings = 0 } of people) {
    if (!reviewed || !rating || rating <= 0 || numRatings <= 0) continue;
    total += numRatings;
    weighted += rating * numRatings;
  }
  return total > 0 ? { rating: Math.round((weighted / total) * 10) / 10, numRatings: total } : {};
}

/** The first person keeps the reviews, because their numbers are not to be trusted here. */
function split(spellings: Spelling[], groups: number[][]): Spelling[][] {
  const others = groups.map((ids) =>
    spellings
      .filter(({ legacyId }) => legacyId !== undefined && ids.includes(legacyId))
      .map((spelling) => ({ ...spelling, reviewed: false })),
  );
  const names = new Set(others.flat().map(({ name }) => name));
  const ids = new Set(others.flat().map(({ legacyId }) => legacyId));
  const own = spellings.map((s) => (ids.has(s.legacyId) ? { ...s, legacyId: undefined } : s));
  const rest = own.filter(({ name }) => !names.has(name));
  const reviews = own.filter(({ name }) => names.has(name)).map((s) => ({ ...s, name: "" }));
  const first = rest.length > 0 ? [...rest, ...reviews] : own;
  return [first, ...others.filter((group) => group.length > 0)];
}

/** Sorted by `slug`, which is unique: the second John Smith is "john-smith-2". */
export function buildProfessorRegistry(inputs: RegistryInputs): ProfessorRegistryEntry[] {
  const sameAs = new Map<string, string>();
  for (const [first, ...others] of inputs.overrides?.merge ?? []) {
    for (const other of others) sameAs.set(other, first);
  }

  const people = new Map<string, Spelling[]>();
  const add = (input: NamedInput, reviewed = false) => {
    const own = keyOf(input.name) && keyOf(formatName(input.name));
    if (!own) return;
    const key = sameAs.get(own) ?? own;
    const list = people.get(key) ?? [];
    list.push({ ...input, name: trimName(input.name), reviewed });
    people.set(key, list);
  };
  for (const input of inputs.rmp) add(input, true);
  for (const input of inputs.grades) add(input);
  for (const name of [...inputs.schedules, ...inputs.feedback]) add({ name });

  for (const { key, groups } of inputs.overrides?.split ?? []) {
    const spellings = people.get(key);
    if (!spellings) continue;
    const [first, ...others] = split(spellings, groups);
    people.set(key, first);
    for (const [i, other] of others.entries()) people.set(`${key}|${i + 2}`, other);
  }

  const entries = [...people.values()].map((spellings): ProfessorRegistryEntry => {
    const names = new Set(spellings.map((s) => s.name).filter(Boolean));
    const name = formatName(fullestName(names));
    names.delete(name);
    const ids = new Set(spellings.flatMap((s) => s.legacyId ?? []));
    return {
      slug: slugify(name) || "professor",
      name,
      legacyIds: [...ids].sort((a, b) => a - b),
      ...combineReviews(spellings),
      aliases: [...names].sort((a, b) => a.localeCompare(b)),
    };
  });
  entries.sort((a, b) => a.slug.localeCompare(b.slug) || a.name.localeCompare(b.name));

  const seen = new Map<string, number>();
  for (const entry of entries) {
    const count = (seen.get(entry.slug) ?? 0) + 1;
    seen.set(entry.slug, count);
    if (count > 1) entry.slug += `-${count}`;
  }
  return entries;
}

/** Finds the place of a professor in the list, by number or by any spelling of the name. */
export type ProfessorFinder = (name: string, legacyId?: number) => number | null;

export function professorFinder(entries: readonly ProfessorRegistryEntry[]): ProfessorFinder {
  const byId = new Map<number, number>();
  const byKey = new Map<string, number>();
  for (const [i, { legacyIds, name, aliases }] of entries.entries()) {
    for (const id of legacyIds) if (!byId.has(id)) byId.set(id, i);
    for (const key of [name, ...aliases].map(keyOf)) {
      if (key && !byKey.has(key)) byKey.set(key, i);
    }
  }
  return (name, legacyId) =>
    (legacyId === undefined ? undefined : byId.get(legacyId)) ?? byKey.get(keyOf(name)) ?? null;
}
