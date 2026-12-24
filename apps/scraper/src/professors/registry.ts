/**
 * The list of professors, one entry per person. The same person is spelled in different ways
 * by the timetable, the grades, the surveys and RateMyProfessors, and can be on
 * RateMyProfessors more than once.
 */

import { slugify } from "@uoplan/data/words";
import {
  doubleFirstName,
  formatName,
  fullestName,
  matchKey,
  readEntities,
  trimName,
  words,
} from "./names.ts";

export interface NamedInput {
  name: string;
  /** The number on RateMyProfessors. */
  legacyId?: number;
  rating?: number | null;
  numRatings?: number;
}

export interface RegistryInputs {
  rmp: NamedInput[];
  grades: NamedInput[];
  schedules: string[];
  feedback: string[];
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
  const key = matchKey(formatName(name));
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

/** Jean-Pierre and Jean-François Couture have the same first and last word. */
function byFirstName(spellings: Spelling[]): Spelling[][] {
  const doubles = spellings.map((s) => doubleFirstName(s.name));
  // "Jean-P. Couture" may be short for "Jean-Pierre Couture".
  const people = [...new Set(doubles)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .reduce<string[]>((all, d) => (all.some((o) => o.startsWith(d)) ? all : [...all, d]), []);
  if (people.length < 2) return [spellings];
  const groups = people.map((own) =>
    spellings.filter((_, i) => doubles[i] && own.startsWith(doubles[i])),
  );
  const plain = spellings.filter((_, i) => !doubles[i]);
  return plain.length > 0 ? [...groups, plain] : groups;
}

const hasId = (person: Spelling[]) => person.some((s) => s.legacyId !== undefined);

/** Joins "Jaskolka Jason" with "Jason Jaskolka", and "Lina Al Hassan" with "Lina AlHassan". */
function joinSame(people: Spelling[][]): Spelling[][] {
  const found = new Map<string, Spelling[]>();
  const kept = new Set<Spelling[]>();
  for (const person of people) {
    const names = person.map((s) => words(formatName(s.name))).filter((all) => all.length > 1);
    const spaced = names.map((all) => all.join(""));
    const turned = names.map((all) => all.toSorted().join(" "));
    const same =
      spaced.map((key) => found.get(key)).find((other) => other) ??
      // James Anthony and Anthony James can both be on RateMyProfessors.
      turned
        .map((key) => found.get(key))
        .find((other) => other && !(hasId(other) && hasId(person)));
    if (same) same.push(...person);
    else kept.add(person);
    for (const key of [...spaced, ...turned]) if (!found.has(key)) found.set(key, same ?? person);
  }
  return [...kept];
}

/** Sorted by `slug`, which is unique: the second John Smith is "john-smith-2". */
export function buildProfessorRegistry(inputs: RegistryInputs): ProfessorRegistryEntry[] {
  const all: Spelling[] = [
    ...inputs.rmp.map((input) => ({ ...input, reviewed: true })),
    ...inputs.grades.map((input) => ({ ...input, reviewed: false })),
    ...[...inputs.schedules, ...inputs.feedback].map((name) => ({ name, reviewed: false })),
  ];
  const known = new Set(all.map(({ name }) => keyOf(name)));
  const byKey = new Map<string, Spelling[]>();
  for (const spelling of all) {
    const read = readEntities(spelling.name);
    const name = trimName(known.has(keyOf(read)) ? read : spelling.name);
    const key = keyOf(name);
    if (key) byKey.set(key, [...(byKey.get(key) ?? []), { ...spelling, name }]);
  }
  const people = joinSame([...byKey.values()].flatMap(byFirstName));

  const firstWords = new Map<string, number>();
  for (const name of new Set(all.map((s) => s.name))) {
    const [first] = words(name);
    firstWords.set(first, (firstWords.get(first) ?? 0) + 1);
  }
  /** Of "Jaskolka Jason" and "Jason Jaskolka", those that start with the usual first name. */
  const inOrder = (names: string[]) => {
    const firsts = [...new Set(names.map((name) => words(name)[0]))];
    const usual = firsts.reduce((a, b) => (firstWords.get(b)! > firstWords.get(a)! ? b : a));
    return names.filter((name) => words(name)[0] === usual);
  };

  const entries = people.map((spellings): ProfessorRegistryEntry => {
    const names = new Set(spellings.map((s) => s.name).filter(Boolean));
    const name = formatName(fullestName(inOrder([...names])));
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

const spaced = (name: string) => words(formatName(name)).join(" ");

/** Finds the place of a professor in the list, by number or by any spelling of the name. */
export type ProfessorFinder = (name: string, legacyId?: number) => number | null;

export function professorFinder(entries: readonly ProfessorRegistryEntry[]): ProfessorFinder {
  const byId = new Map<number, number>();
  const byName = new Map<string, number>();
  const byKey = new Map<string, number>();
  for (const [i, { legacyIds, name, aliases }] of entries.entries()) {
    for (const id of legacyIds) if (!byId.has(id)) byId.set(id, i);
    for (const spelling of [name, ...aliases]) {
      const key = keyOf(spelling);
      if (!key) continue;
      if (!byName.has(spaced(spelling))) byName.set(spaced(spelling), i);
      if (!byKey.has(key)) byKey.set(key, i);
    }
  }
  const byWords = (name: string) =>
    keyOf(name) ? (byName.get(spaced(name)) ?? byKey.get(keyOf(name))) : undefined;
  return (name, legacyId) =>
    (legacyId === undefined ? undefined : byId.get(legacyId)) ??
    byWords(name) ??
    byWords(readEntities(name)) ??
    null;
}
