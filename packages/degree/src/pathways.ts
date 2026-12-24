/**
 * Ways through a program that the catalogue prints one after the other.
 *
 * "Thesis option" and "Course option" stand above the tables on the page, and
 * those words are missing from the rows. What is left is a list of sections
 * that starts over: "Compulsory Courses", "Thesis", "Compulsory Courses"….
 */

import type { Part, Slot } from "./parts.ts";

/** Credits so far, before the ones that are not known are given out. */
const known = (part: Part): number =>
  part.kind === "all" ? size(part.parts) : Number.isNaN(part.credits) ? 0 : part.credits;
const size = (parts: Part[]) => parts.reduce((total, part) => total + known(part), 0);

const heading = (part: Part) =>
  part.kind === "all" ? part.title.toLowerCase().replaceAll(/\(\d.*\)|s\b|[^\p{L}\d]/gu, "") : "";
const NAMED = /^(?:course(?:work)?|project|thesis|research) .*option$/i;
/** "Master's with thesis" above the tables, with "Compulsory courses" under it. */
const HEADED = /\b(?:thesis|coursework|research paper|project|option|stream)\b/i;
const isHeaded = (part: Part) =>
  part.kind === "all" &&
  HEADED.test(part.title) &&
  part.parts.some((inner) => inner.kind === "all" && inner.title !== "");
const isPeriod = (part: Part) => /\b(?:years?|terms?)\b/i.test(part.title);

function slotsIn(part: Part): Slot[] {
  if (part.kind === "slot") return [part];
  return "parts" in part ? part.parts.flatMap(slotsIn) : [];
}

/** What a slot has in common with one that asks the same, for another number of credits. */
const askOf = ({ title, courses }: Slot) =>
  courses.length > 0 ? courses : [title.toLowerCase().replaceAll(/\d+/g, "")];

/** Whether most of a section was asked for already, and nobody takes a course twice. */
function isAskedIn(run: Part[], part: Part): boolean {
  const required = (p: Part) => slotsIn(p).filter(isRequired);
  const before = new Set(run.flatMap(required).map((slot) => slot.courses[0]));
  const again = required(part).filter((slot) => before.has(slot.courses[0]));
  return size(again) > known(part) / 2;
}

const isRequired = (slot: Slot) => slot.courses.length === 1 && slot.filters.length === 0;

export function joinPathways(parts: Part[]): Part[] {
  /** Where each heading was first seen. */
  const order = new Map<string, number>();
  const runs: Part[][] = [[]];
  for (const part of parts) {
    const run = runs.at(-1)!;
    const name = heading(part);
    const place = order.get(name);
    const isRepeat = run.some((other) => heading(other) === name);
    const isBack = place !== undefined && place < (order.get(heading(run[0] ?? part)) ?? 0);
    const startsOver =
      name !== "" &&
      (((isRepeat || isBack) && !isPeriod(part)) ||
        ((NAMED.test(part.title) || isHeaded(part)) && run.length > 0) ||
        isAskedIn(run, part));
    if (startsOver && known(part) > 0) runs.push([part]);
    else run.push(part);
    if (name && place === undefined) order.set(name, order.size);
  }
  if (runs.length === 1) return parts;

  // "Compulsory Core Courses" at the top of the first one goes with all of them.
  const start = runs[0].findIndex((part) => heading(part) === heading(runs[1][0]));
  if (start > 0) runs.unshift(runs[0].splice(0, start));

  // Rows for everyone come before or after the pathways, and are like none of them.
  const isAlone = runs.map(
    (run) => !isHeaded(run[0]) && !runs.some((other) => other !== run && isLike(run, other)),
  );
  if (isHeaded(runs[1][0]) && !isHeaded(runs[0][0])) isAlone[0] = true;
  const before = isAlone[0] ? runs.shift()! : [];
  const after = runs.length > 1 && isAlone.at(-1) ? runs.pop()! : [];
  // Only "Clinical Placements" again, after a long pathway, is the end of it.
  const longest = Math.max(...runs.map(size));
  const ways: Part[][] = [];
  for (const run of runs) {
    const last = ways.at(-1);
    if (!last || run.length > 1 || size(run) >= longest / 4) ways.push(run);
    else if (!last.some((part) => heading(part) === heading(run[0]))) last.push(...run);
  }
  if (ways.length === 1) return [...before, ...ways[0], ...after];
  return [...before, oneOf(ways), ...after];
}

/** Pathways take some of the same courses, or are as long as each other. */
function isLike(run: Part[], other: Part[]): boolean {
  const asked = new Set(other.flatMap(slotsIn).flatMap(askOf));
  return (
    size(run) === size(other) ||
    run
      .flatMap(slotsIn)
      .flatMap(askOf)
      .some((a) => asked.has(a))
  );
}

/** Headings that do not tell pathways apart. */
const COMMON = /^(?:compuls|option|elective|cours|area|concentration)|\b(?:years?|terms?)\b/i;

function oneOf(pathways: Part[][]): Part {
  const parts = pathways.map((run): Part => {
    if (run.length === 1) return run[0];
    const isOwn = (part: Part) =>
      "parts" in part &&
      !COMMON.test(part.title) &&
      pathways.some((other) => !other.some((p) => heading(p) === heading(part)));
    const title = run.filter(isOwn).map((part) => part.title.replace(/:$/, ""));
    return { kind: "all", title: title.join(", "), credits: size(run), parts: run };
  });
  return { kind: "one", title: "", credits: parts[0].credits, parts };
}

const ONE_BELOW = /\bone of the\b|\bchosen\b|\b(?:Option|Profile) or the\b/;

/** "24 units from one of the profiles below": what follows and is as long is its choices. */
export function joinProfiles(parts: Part[]): Part[] {
  for (const [i, part] of parts.entries()) {
    const slot = slotsIn(part).find((s) => ONE_BELOW.test(s.title) && s.courses.length === 0);
    if (!slot) continue;
    const isProfile = (p: Part, at: number) =>
      at > i && p.kind === "all" && known(p) === slot.credits;
    const from = parts.findIndex(isProfile);
    const to = parts.findLastIndex(isProfile);
    if (from < to) {
      const choice: Part = { ...slot, kind: "one", parts: parts.slice(from, to + 1) };
      return joinProfiles([
        ...parts.slice(0, i),
        replace(part, slot, choice),
        ...parts.slice(i + 1, from),
        ...parts.slice(to + 1),
      ]);
    }
    if (part !== slot) continue;
    const rows = parts.slice(i + 1);
    const lists = rows.findIndex((row) => row.kind === "all" && row.title !== "");
    const end = lists < 0 ? rows.length : lists;
    const choices = divide(rows.slice(0, end), slot.credits);
    if (choices.length > 1) {
      const choice: Part = { ...slot, kind: "one", parts: choices };
      return [...parts.slice(0, i), choice, ...rows.slice(end)];
    }
  }
  return parts.map((part) =>
    part.kind === "all" ? { ...part, parts: joinProfiles(part.parts) } : part,
  );
}

/** The rows in stretches of `credits` each, or nothing when that does not work out. */
function divide(parts: Part[], credits: number): Part[] {
  const stretches: Part[][] = [];
  let left = 0;
  for (const part of parts) {
    if (left === 0) {
      stretches.push([]);
      left = credits;
    }
    stretches.at(-1)!.push(part);
    left -= known(part);
    if (left < 0) return [];
  }
  return left > 0
    ? []
    : stretches.map((rows) => ({ kind: "all", title: "", credits, parts: rows }));
}

function replace(part: Part, old: Part, by: Part): Part {
  if (part === old) return by;
  return "parts" in part ? { ...part, parts: part.parts.map((p) => replace(p, old, by)) } : part;
}
