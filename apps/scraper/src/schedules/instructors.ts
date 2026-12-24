const PLACEHOLDER = /^(staff|tba|tbd|to be announced|-)?$/i;

export function isPlaceholder(name: string | null): boolean {
  return name === null || PLACEHOLDER.test(name);
}

/** Distinct real names in order, or undefined when nobody is named yet. */
export function realInstructors(names: string[]): string[] | undefined {
  const real = [...new Set(names)].filter((name) => !isPlaceholder(name));
  return real.length > 0 ? real : undefined;
}

/** A meeting never names the same person twice, and "Staff" always stands alone. */
function canTeachTogether(names: string[]): boolean {
  if (names.length === 1) return true;
  return new Set(names).size === names.length && !names.some(isPlaceholder);
}

/**
 * Who teaches each meeting (the first name, when several do). PeopleSoft prints the
 * instructors of all meetings as one list, without saying where one meeting's names end
 * and the next one's begin. A meeting gets a name only when every way of cutting the
 * list gives it that name, and null otherwise.
 */
export function assignInstructors(names: string[], meetings: number): (string | null)[] {
  if (names.length < meetings) return Array.from({ length: meetings }, () => null);
  if (names.length === meetings) return names;

  // ends[m]: where the first m meetings can end in the list; starts[m]: where meeting m
  // can start so that the rest of the list still fits the remaining meetings.
  const range = names.map((_, i) => i);
  const fits = (from: number, to: number) => from < to && canTeachTogether(names.slice(from, to));
  const ends: number[][] = [[0]];
  for (let m = 0; m < meetings; m++) {
    ends.push(range.map((i) => i + 1).filter((to) => ends[m].some((from) => fits(from, to))));
  }
  const starts: number[][] = [];
  starts[meetings] = [names.length];
  for (let m = meetings - 1; m >= 0; m--) {
    starts[m] = range.filter((from) => starts[m + 1].some((to) => fits(from, to)));
  }

  return Array.from({ length: meetings }, (_, m) => {
    const options = ends[m].flatMap((from) =>
      starts[m + 1].filter((to) => fits(from, to)).map((to) => names.slice(from, to)),
    );
    return options[0]?.find((name) => options.every((o) => o.includes(name))) ?? null;
  });
}
