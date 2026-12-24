/**
 * The list of professors, one entry per person. The same person is spelled in different ways
 * by the timetable, the grades, the surveys and RateMyProfessors, and can be on
 * RateMyProfessors more than once.
 */

import { slugify } from "@uoplan/data/words";
import {
  formatName,
  fullestName,
  lastNameLast,
  matchKey,
  readAccents,
  readEntities,
  repairName,
  trimName,
  words,
} from "./names.ts";
import { byFirstName, joinSecondSurnames, joinTurned, joinTypos, sectionsOf } from "./same.ts";
import type { Spelling, Spellings } from "./same.ts";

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
  /** For each name in the last three, how many sections of each subject it has. */
  subjects?: ReadonlyMap<string, ReadonlyMap<string, number>>;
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

/** Nobody is called "Staff". */
const NOBODY = new Set(["staff", "tba", "tbd"]);

function keyOf(name: string): string {
  const key = matchKey(formatName(name));
  return NOBODY.has(key) ? "" : key;
}

/** Former addresses of people whose name there is in none of the sources any more. */
const FORMER: Record<string, string> = {
  "Aleksandra Nastic": "Aleksandra Nasti",
  "Catherine Bielajew": "Kate Bielajew",
  "Corrie John Bayley daCosta": "Corrie John Bayle",
  "Greg Silasi": "Gergely Silasi",
};

function combineReviews(people: Spellings): Pick<ProfessorRegistryEntry, "rating" | "numRatings"> {
  let total = 0;
  let weighted = 0;
  for (const { reviewed, rating, numRatings = 0 } of people) {
    if (!reviewed || !rating || rating <= 0 || numRatings <= 0) continue;
    total += numRatings;
    weighted += rating * numRatings;
  }
  return total > 0 ? { rating: Math.round((weighted / total) * 10) / 10, numRatings: total } : {};
}

/** Sorted by `slug`, which is unique: the second John Smith is "john-smith-2". */
export function buildProfessorRegistry(inputs: RegistryInputs): ProfessorRegistryEntry[] {
  const taught = (input: NamedInput): Spelling => ({
    ...input,
    raw: input.name,
    reviewed: false,
    subjects: inputs.subjects?.get(input.name),
  });
  const all: Spelling[] = [
    ...inputs.rmp.map((input) => ({ ...input, raw: input.name, reviewed: true })),
    // There is one for every section.
    ...new Map(inputs.grades.map((g) => [`${g.name}|${g.legacyId}`, taught(g)])).values(),
    ...[...inputs.schedules, ...inputs.feedback].map((name) => taught({ name })),
  ];
  const known = new Set(all.map(({ name }) => keyOf(name)));
  const knownWords = new Set(all.flatMap(({ name }) => name.match(/\p{L}+/gu) ?? []));
  const byKey = new Map<string, Spelling[]>();
  for (const spelling of all) {
    const ordered = lastNameLast(spelling.name);
    const read = readEntities(ordered);
    const name = trimName(known.has(keyOf(read)) ? read : ordered);
    const key = keyOf(readAccents(name, knownWords));
    if (key) byKey.set(key, [...(byKey.get(key) ?? []), { ...spelling, name }]);
  }
  // Twice, as all of a person's spellings are needed to tell double first names apart, and
  // someone apart can still have a name in another order.
  const apart = joinTurned([...byKey.values()]).flatMap(byFirstName);
  const people = joinTypos(joinSecondSurnames(joinTurned(apart)));

  const firstWords = new Map<string, number>();
  for (const name of new Set(all.map((s) => s.name))) {
    const [first] = words(name);
    firstWords.set(first, (firstWords.get(first) ?? 0) + 1);
  }
  /** Of "Jaskolka Jason" and "Jason Jaskolka", those that start with the best first name. */
  const inOrder = (names: string[], score: (first: string) => number) => {
    const firsts = [...new Set(names.map((name) => words(name)[0]))];
    const best = firsts.reduce((a, b) => (score(b) > score(a) ? b : a));
    return names.filter((name) => words(name)[0] === best);
  };
  const usual = (first: string) => firstWords.get(first) ?? 0;

  const entries = people.map((spellings): ProfessorRegistryEntry => {
    const good = spellings.filter((s) => !s.aside);
    const goodNames = [...new Set(good.map((s) => s.name))];
    /** The school knows better than RateMyProfessors which name comes first. */
    const used = (first: string) =>
      sectionsOf(good.filter((s) => words(s.name)[0] === first)) * all.length + usual(first);
    const isTurned = goodNames.some((a) =>
      goodNames.some((b) => words(a).length > 1 && words(a)[0] === words(b).at(-1)),
    );
    const name = repairName(
      readAccents(formatName(fullestName(inOrder(goodNames, isTurned ? used : usual))), knownWords),
    );
    const names = new Set(spellings.map((s) => s.name));
    // "Andreacute Vellino" is an old address of André Vellino.
    for (const s of spellings) if (slugify(s.raw) !== slugify(s.name)) names.add(s.raw);
    for (const n of Object.keys(FORMER)) if (names.has(n)) names.add(FORMER[n]);
    // Search engines know the address, so it stays when only the name shown is corrected.
    const slug = slugify(formatName(fullestName(inOrder(goodNames, usual)))) || "professor";
    if (slug === slugify(name)) names.delete(name);
    else names.add(name);
    const ids = new Set(spellings.flatMap((s) => s.legacyId ?? []));
    return {
      slug,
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
