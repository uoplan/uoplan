/** Works out how many credits each part of a program is worth. */

import type { Catalogue } from "./catalogue.ts";
import { matches } from "./filter.ts";
import { atLevels } from "./lists.ts";
import { isSlot, LIST, sum, UNKNOWN } from "./parts.ts";
import type { Part, Slot } from "./parts.ts";
import type { Choice, Minimum } from "./title.ts";

/** Credits stated or implied by a program's name; NaN when it can be anything. */
export function statedCredits(title: string): number {
  const stated = /\((\d+(?:\.\d+)?)\s*credits?\b/i.exec(title);
  if (stated) return Number(stated[1]);
  const isHonours = /^(?:Joint )?Honours (?:B|Env)|spécialisé/.test(title);
  const isCombined = / (?:and|et) (?:B|Doc|Juris|Lic|Master|Formation)|two years|Second Entry/.test(
    title,
  );
  return isHonours && !isCombined ? 120 : UNKNOWN;
}

/** Any course, for the credits that are missing: "Sufficient free electives", or a row of its own. */
export function fill(parts: Part[], credits: number): Part[] {
  const any = (title: string): Slot => ({
    kind: "slot",
    title,
    credits,
    courses: [],
    filters: [{}],
  });
  const isRest = (part: Part) => part.kind === "note" && SUFFICIENT.test(part.title);
  for (const [i, part] of parts.entries()) {
    if (isRest(part)) return parts.with(i, any(part.title));
    if (part.kind === "all" && part.parts.some(isRest)) {
      const filled = fill(part.parts, credits);
      return parts.with(i, { ...part, credits: sum(filled), parts: filled });
    }
  }
  return [...parts, any("")];
}

const SUFFICIENT = /sufficient|free elective/i;

/** "A. Credits Included in the Major CGPA (13.5 credits)" */
export function headingCredits(title: string): number | undefined {
  // "List A (minimum of 12 units)" is longer than that.
  if (LIST.test(title)) return undefined;
  const stated = /(\d+(?:\.\d+)?) ?(?:course )?(?:credits?|units?)\b|\((\d+\.\d)\)$/i.exec(title);
  return stated ? Number(stated[1] ?? stated[2]) : undefined;
}

/** Gives `total` out to the parts whose credits are not known. */
export function settleAll(parts: Part[], total: number): Part[] {
  const isOpen = (part: Part): boolean =>
    Number.isNaN(part.credits) &&
    (part.kind !== "all" || part.parts.length === 0 || part.parts.every(isOpen));
  const settled = parts.map((part) => (isOpen(part) ? part : settle(part, UNKNOWN)));
  const open = settled.filter(isOpen);
  if (open.length === 0) return settled;
  const left = total - sum(settled.filter((part) => !isOpen(part)));
  const taker =
    open.find((part) => SUFFICIENT.test(part.title)) ??
    open.find((part) => part.kind !== "slot") ??
    open.find((part) => !/requirement/i.test(part.title));
  return settled.map((part) =>
    isOpen(part) ? settle(part, part === taker && left > 0 ? left : 0) : part,
  );
}

function settle(part: Part, given: number): Part {
  if (part.kind === "note") return part;
  const credits = Number.isNaN(part.credits) ? given : part.credits;
  if (isSlot(part)) {
    const isNote = Number.isNaN(part.credits) && !(given > 0);
    return isNote ? { kind: "note", title: part.title, credits: 0 } : { ...part, credits };
  }
  if (part.kind === "all") {
    const parts = settleAll(part.parts, credits);
    return { ...part, parts, credits: sum(parts) };
  }
  const parts = part.parts.map((option) => settle(option, credits));
  return { ...part, parts, credits: parts[0]?.credits ?? 0 };
}

/** Splits after the row where the program is full. What follows are lists of courses. */
export function splitAt(parts: Part[], total: number): { kept: Part[]; rest: Part[] } {
  const kept: Part[] = [];
  let left = total;
  for (const [i, part] of parts.entries()) {
    if (left === 0) {
      // "The language requirement must be met" comes last and has no credits.
      const isFree = (other: Part) =>
        other.credits === 0 && !("parts" in other && other.parts.length === 0);
      const after = parts.slice(i);
      return {
        kept: [...kept, ...after.filter(isFree)],
        rest: after.filter((other) => !isFree(other)),
      };
    }
    if (part.kind === "all" && part.credits > left) {
      const inner = splitAt(part.parts, left);
      if (inner.rest.length === 0) break;
      kept.push({ ...part, parts: inner.kept, credits: left });
      return { kept, rest: [...inner.rest, ...parts.slice(i + 1)] };
    }
    kept.push(part);
    left -= part.credits;
  }
  return { kept: parts, rest: [] };
}

/**
 * Some lists are shorter than the credits asked for, because rows are missing
 * from the data. Something else then has to count, but only a person can say what.
 */
export function complete(part: Part, catalogue: Catalogue): Part {
  if (part.kind === "note") return part;
  if (!isSlot(part)) return { ...part, parts: part.parts.map((p) => complete(p, catalogue)) };
  const listed = part.courses.map(
    (code) => catalogue.course(code)?.credits ?? catalogue.usualCredits,
  );
  const isShort = part.filters.length === 0 && listed.reduce((a, b) => a + b, 0) < part.credits;
  return isShort ? { ...part, filters: [{ approval: true }] } : part;
}

/** "with at least 1.0 credit at the 3000-level" becomes a part of its own, beside the rest. */
export function splitMinimums(part: Part, catalogue: Catalogue): Part {
  if (part.kind === "note") return part;
  if (!isSlot(part)) return { ...part, parts: part.parts.map((p) => splitMinimums(p, catalogue)) };
  const { minimums = [], ...slot } = part;
  const parts = minimums.flatMap((minimum): Slot[] => {
    const { courses, filters } = within(slot, minimum, catalogue);
    const isEmpty = courses.length + filters.length === 0;
    return isEmpty
      ? []
      : [{ ...slot, title: minimum.title, credits: minimum.credits, courses, filters }];
  });
  const left = slot.credits - sum(parts);
  if (parts.length === 0 || left < 0) return slot;
  const rest: Slot = { ...slot, title: "", credits: left };
  return { ...slot, kind: "all", parts: left > 0 ? [...parts, rest] : parts };
}

/** What a part of a slot can be filled with: what it says itself, if the whole slot allows it. */
function within(slot: Slot, { courses, filters }: Minimum, catalogue: Catalogue): Choice {
  const [filter] = filters;
  if (courses.length > 0 || filters.length !== 1 || filter.faculties) return { courses, filters };
  if (!filter.subjects) return atLevels(slot, filter.levels);
  const names = new Set(filter.subjects.map((s) => s.subject));
  const both = atLevels(slot, filter.levels ?? filter.subjects[0].levels);
  const inBoth = both.filters.flatMap((own) => {
    // "in the approved list, with at least 1.0 credit in EURR"
    if (!own.subjects) return [{ ...filter, ...(own.levels && { levels: own.levels }) }];
    const subjects = own.subjects.filter((s) => names.has(s.subject));
    return subjects.length > 0 ? [{ ...own, subjects }] : [];
  });
  const listed = both.courses.filter((code) => matches(filter, code, catalogue));
  return listed.length + inBoth.length > 0
    ? { courses: listed, filters: inBoth }
    : { courses, filters };
}
