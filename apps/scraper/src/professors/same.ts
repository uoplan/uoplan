/** Which spellings are the same person, beyond having the same first and last word. */

import { doubleFirstName, formatName, words } from "./names.ts";

export interface Spelling {
  name: string;
  /** As the source has it. */
  raw: string;
  legacyId?: number;
  rating?: number | null;
  numRatings?: number;
  /** From RateMyProfessors, which does not say what someone teaches. */
  reviewed: boolean;
  /** How many sections of each subject the timetable, grades and surveys have under this name. */
  subjects?: ReadonlyMap<string, number>;
  /** Not good enough to show: misspelled, or with a surname the school leaves out. */
  aside?: boolean;
}

/** Everything known about one person. */
export type Spellings = Spelling[];

const isTaught = (person: Spellings) => person.some((s) => !s.reviewed);

function subjectsOf(person: Spellings): Map<string, number> {
  const all = new Map<string, number>();
  // The timetable and the surveys can have the same spelling, with the same subjects.
  for (const subjects of new Set(person.map((s) => s.subjects))) {
    for (const [subject, sections] of subjects ?? []) {
      all.set(subject, (all.get(subject) ?? 0) + sections);
    }
  }
  return all;
}

export const sectionsOf = (person: Spellings): number =>
  [...subjectsOf(person).values()].reduce((a, b) => a + b, 0);

/** The part of the first one's sections in subjects of the second. Unknown without both. */
function sharedPart(person: Spellings, other: Spellings): number | undefined {
  const [own, others] = [subjectsOf(person), subjectsOf(other)];
  if (own.size === 0 || others.size === 0) return undefined;
  const shared = [...own].filter(([subject]) => others.has(subject));
  return shared.reduce((sum, [, sections]) => sum + sections, 0) / sectionsOf(person);
}

/** Jean-Pierre and Jean-François Couture have the same first and last word. */
export function byFirstName(spellings: Spellings): Spellings[] {
  const doubles = spellings.map((s) => doubleFirstName(s.name));
  // "Jean-P. Couture" may be short for "Jean-Pierre Couture".
  const people = [...new Set(doubles)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .reduce<string[]>((all, d) => (all.some((o) => o.startsWith(d)) ? all : [...all, d]), []);
  if (people.length === 0) return [spellings];
  const groups = people.map((own) =>
    spellings.filter((_, i) => doubles[i] && own.startsWith(doubles[i])),
  );
  const plain = spellings.filter((_, i) => !doubles[i]);
  if (plain.length === 0) return groups;
  // The grades of André-Yves Tremblay (CHG) are under "André Tremblay", who teaches SOC, so
  // one subject in common is not enough.
  const same = groups.length === 1 && (sharedPart(plain, groups[0]) ?? 1) >= 0.5;
  return same ? [spellings] : [...groups, plain];
}

const hasId = (person: Spellings) => person.some((s) => s.legacyId !== undefined);

const wordsOf = (person: Spellings) =>
  person.map((s) => words(formatName(s.name))).filter((all) => all.length > 1);

/** Joins "Jaskolka Jason" with "Jason Jaskolka", and "Lina Al Hassan" with "Lina AlHassan". */
export function joinTurned(people: Spellings[]): Spellings[] {
  const found = new Map<string, Spellings>();
  const kept = new Set<Spellings>();
  for (const person of people) {
    const names = wordsOf(person);
    const spaced = names.map((all) => all.join(""));
    const turned = names.map((all) => all.toSorted().join(" "));
    let same = spaced.map((key) => found.get(key)).find((other) => other);
    for (const other of turned.map((key) => found.get(key))) {
      if (same || !other) continue;
      // James Anthony and Anthony James can both be on RateMyProfessors, but if only one of
      // them ever teaches, the other is the same name in the wrong order.
      const both = hasId(other) && hasId(person);
      if (both && isTaught(other) === isTaught(person)) continue;
      same = other;
      if (both) for (const s of isTaught(person) ? other : person) s.aside = true;
    }
    if (same) same.push(...person);
    else kept.add(person);
    for (const key of [...spaced, ...turned]) if (!found.has(key)) found.set(key, same ?? person);
  }
  return [...kept];
}

/** Whether they differ in one letter, or in the order of two. */
function isTypo(a: string, b: string): boolean {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return (
    a !== b &&
    (x.slice(1) === y.slice(1) ||
      x === y.slice(1) ||
      x.slice(1) === y ||
      (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)))
  );
}

/** "Erin McCuaig" and "Erin McCuaig-Lambrinakos". */
const addsSurname = (short: string[], long: string[]) =>
  short[0] === long[0] &&
  long.slice(1, -1).includes(short.at(-1)!) &&
  short.at(-1)!.length > 2 &&
  short.every((word) => long.includes(word));

/** Marks the names of whoever teaches less, and adds them to the other. */
function add(a: Spellings, b: Spellings): Spellings {
  const [less, more] = sectionsOf(a) < sectionsOf(b) ? [a, b] : [b, a];
  return [...more, ...less.map((s) => ({ ...s, aside: true }))];
}

/** Joins the pairs that `match`, except where someone has more than one candidate. */
function joinPairs(
  people: Spellings[],
  keys: (person: Spellings) => string[],
  resembles: (a: string[][], b: string[][]) => boolean,
  isSame: (a: Spellings, b: Spellings) => boolean,
): Spellings[] {
  const names = new Map(people.map((person) => [person, wordsOf(person)]));
  const candidates = new Map<Spellings, Set<Spellings>>();
  const near = new Map<string, Spellings[]>();
  for (const person of people) {
    for (const key of new Set(keys(person))) {
      const others = near.get(key) ?? [];
      near.set(key, others);
      for (const other of others) {
        if (!resembles(names.get(person)!, names.get(other)!)) continue;
        candidates.set(person, (candidates.get(person) ?? new Set()).add(other));
        candidates.set(other, (candidates.get(other) ?? new Set()).add(person));
      }
      others.push(person);
    }
  }
  const done = new Set<Spellings>();
  return people.flatMap((person) => {
    if (done.has(person)) return [];
    const [other, ...more] = candidates.get(person) ?? [];
    if (!other || more.length > 0 || candidates.get(other)!.size > 1 || !isSame(person, other)) {
      return [person];
    }
    done.add(other);
    return [add(person, other)];
  });
}

/** Joins people of whom one name has a second surname. */
export function joinSecondSurnames(people: Spellings[]): Spellings[] {
  const [firsts, lasts] = [new Map<string, number>(), new Map<string, number>()];
  const count = (counts: Map<string, number>, all: Iterable<string>) => {
    for (const word of new Set(all)) counts.set(word, (counts.get(word) ?? 0) + 1);
  };
  for (const names of people.map(wordsOf)) {
    count(
      firsts,
      names.map(([first]) => first),
    );
    count(
      lasts,
      names.flatMap(([, ...rest]) => rest),
    );
  }
  /** How many people would have both words by accident. */
  const chance = (all: string[]) => (firsts.get(all[0])! * lasts.get(all.at(-1)!)!) / people.length;
  const either = (a: string[][], b: string[][]) =>
    a.some((x) => b.some((y) => addsSurname(x, y) || addsSurname(y, x)));
  return joinPairs(
    people,
    (person) => wordsOf(person).map(([first]) => first),
    either,
    (a, b) => {
      const shared = sharedPart(a, b);
      if (shared !== undefined) return shared > 0;
      // RateMyProfessors has no subjects, so there the name itself must be rare.
      const [x, y] = [wordsOf(a), wordsOf(b)];
      const short = [...x, ...y].find((n) => [...x, ...y].some((other) => addsSurname(n, other)))!;
      return isTaught(a) !== isTaught(b) && chance(short) < 0.01;
    },
  );
}

/** Joins a name that was misspelled once or twice with the right one. */
export function joinTypos(people: Spellings[]): Spellings[] {
  const FEW = 2;
  const ends = (names: string[][]) => names.map((all) => `${all[0]} ${all.at(-1)}`);
  return joinPairs(
    people,
    // One of the two words is right.
    (person) => wordsOf(person).flatMap((all) => [`${all[0]} `, ` ${all.at(-1)}`]),
    (a, b) => ends(a).some((x) => ends(b).some((y) => isTypo(x, y))),
    (a, b) => (sharedPart(a, b) ?? 0) > 0 && Math.min(sectionsOf(a), sectionsOf(b)) <= FEW,
  );
}
