/**
 * Finds the best use of the taken courses: each fills at most one slot, and as
 * many slots as possible are filled.
 *
 * Courses are placed one by one. A course that finds its slots full may push
 * another one out to a different slot, and so on along a chain, which is how
 * the best matching of a weighted bipartite graph is found.
 */

/** A course to place. `slots` are the positions of the slots it may fill. */
export interface Item {
  credits: number;
  isDone: boolean;
  slots: readonly number[];
  /** How specific each of `slots` is about the course: the most specific use wins. */
  ranks: readonly number[];
  /** The student chose its slot. */
  isPinned: boolean;
}

export interface Assignment {
  /** Slot of each item, -1 when it is not used. */
  slotOf: number[];
  score: number;
}

// Each weighs more than everything after it together: a choice of the student,
// a credit, a course without credits, a finished course over a planned one, rank.
const PINNED = 1e8;
const CREDIT = 1e5;
const NO_CREDIT = 1e4;
const DONE = 50;

type Needs = readonly (number | null)[];

/** `needs`: the credits of each slot, or null for one that is not part of this choice. */
export function assign(items: readonly Item[], needs: Needs): Assignment {
  const order = items.map((_, i) => i).toSorted((a, b) => items[b].credits - items[a].credits);
  const result = placeAll(items, needs, order);
  // A course worth two others can only trade places with one at a time, so the
  // chains may miss a better place for it. Starting with the small ones finds nearly all.
  if (items.every((item) => item.credits === items[0].credits)) return result;
  const other = placeAll(items, needs, order.toReversed());
  return other.score > result.score ? other : result;
}

function placeAll(items: readonly Item[], needs: Needs, order: readonly number[]): Assignment {
  const slotOf = items.map(() => -1);
  const held: number[][] = needs.map(() => []);

  /** What a slot is worth when it holds these items; -Infinity when one of them adds nothing. */
  function worth(slot: number, holding: readonly number[]): number {
    if (holding.length === 0) return 0;
    const need = needs[slot] ?? 0;
    let credits = 0;
    let smallest = Infinity;
    let extra = 0;
    for (const i of holding) {
      const item = items[i];
      credits += item.credits;
      if (!item.isPinned) smallest = Math.min(smallest, item.credits);
      extra += item.ranks[item.slots.indexOf(slot)];
      if (item.isDone) extra += DONE;
      if (item.isPinned) extra += PINNED;
    }
    if (need === 0)
      return holding.length === 1 || smallest === Infinity ? NO_CREDIT + extra : -Infinity;
    if (credits - smallest >= need || smallest === 0) return -Infinity;
    return Math.min(credits, need) * CREDIT + extra;
  }

  /** The item that has to move, the slot it moves to, and how it came to move. */
  interface Step {
    item: number;
    gain: number;
    from?: { step: Step; slot: number };
  }

  function visits(step: Step, item: number, slot: number): boolean {
    for (let at: Step | undefined = step; at; at = at.from?.step) {
      if (at.item === item || at.from?.slot === slot) return true;
    }
    return false;
  }

  function place(item: number): void {
    const best = new Map<number, Step>();
    const queue: Step[] = [{ item, gain: 0 }];
    let end: { step: Step; slot: number } | null = null;
    let endGain = 0;
    for (let head = 0; head < queue.length; head++) {
      const step = queue[head];
      if (step.from && best.get(step.item) !== step) continue;
      for (const slot of items[step.item].slots) {
        if (needs[slot] === null || slot === slotOf[step.item]) continue;
        const before = step.gain - worth(slot, held[slot]);
        const gain = before + worth(slot, [...held[slot], step.item]);
        if (gain > endGain && !visits(step, -1, slot)) {
          end = { step, slot };
          endGain = gain;
        }
        for (const other of held[slot]) {
          const swapped = held[slot].map((i) => (i === other ? step.item : i));
          const moved = before + worth(slot, swapped);
          if (moved <= (best.get(other)?.gain ?? -Infinity) || visits(step, other, slot)) continue;
          const next: Step = { item: other, gain: moved, from: { step, slot } };
          best.set(other, next);
          queue.push(next);
          if (moved > endGain) {
            // Better to leave the other one out.
            end = { step: next, slot: -1 };
            endGain = moved;
          }
        }
      }
    }
    for (let at = end; at; at = at.step.from ?? null) move(at.step.item, at.slot);
  }

  function move(item: number, slot: number): void {
    const old = slotOf[item];
    if (old >= 0) held[old] = held[old].filter((i) => i !== item);
    if (slot >= 0) held[slot].push(item);
    slotOf[item] = slot;
  }

  for (const item of order) place(item);
  return { slotOf, score: held.reduce((total, holding, slot) => total + worth(slot, holding), 0) };
}
