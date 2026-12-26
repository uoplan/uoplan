/**
 * Does random things to timetables of real courses, in every term there is data for.
 *
 * A failure names its seed: `FUZZ_SEED=… pnpm --filter @uoplan/planner test real` repeats
 * it, as long as the data is the same. `FUZZ_RUNS=500` looks longer.
 */

import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { SchoolData } from "@uoplan/data";
import type { CourseCode } from "@uoplan/data/schema";
import type { SchoolId } from "@uoplan/data/school";
import { createEngine } from "@uoplan/engine";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sectionsOf } from "./calendar.ts";
import { Arranger } from "./engine.ts";
import type { Block, Timetable } from "./engine.ts";
import { distance, homesIn, isClear } from "./homes.ts";
import type { Homes } from "./homes.ts";
import { Planner } from "./planner.ts";
import type { Place } from "./planner.ts";

const root =
  process.env.UOPLAN_DATA ?? path.join(import.meta.dirname, "../../../apps/web/public/data");
const read = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const wasm = new WebAssembly.Module(
  readFileSync(new URL("../../engine/engine.wasm", import.meta.url)),
);

const seed = Number(process.env.FUZZ_SEED) || undefined;
const numRuns = Number(process.env.FUZZ_RUNS) || 25;

/** What to do, and numbers to choose with among what there is at that moment. */
const action = fc.record({
  // What matters most is there more than once.
  what: fc.constantFrom(
    "add",
    "add",
    "add",
    "add",
    "add",
    "remove",
    "exchange",
    "drag",
    "drag",
    "drag back",
    "drag on",
    "block",
    "move block",
    "undo",
    "redo",
    "show",
    "prefer",
    "unpin",
    "never",
    "clear",
  ),
  a: fc.nat(),
  b: fc.nat(),
  c: fc.nat(),
});
type Action = typeof action extends fc.Arbitrary<infer T> ? T : never;

const pick = <T>(all: readonly T[], n: number): T | undefined => all[n % all.length];

/** Courses that were already pushed aside before a drag may get nearer to where they belong. */
const isNearer = (homes: Homes, code: CourseCode, after: Timetable, before: Timetable) => {
  const away = (timetable: Timetable) =>
    Object.keys(before)
      .filter((other) => other !== code)
      .reduce((all, other) => all + distance(homes, other, timetable[other]), 0);
  return away(after) < away(before);
};

/** What there is to choose from, without the sections that are only as good. */
const offered = (places: Place[]) =>
  places
    .map(({ sections, swap }) => ({
      sections: sections.map((s) => s.id).toSorted(),
      takes: swap.sections,
      moves: swap.moves.toSorted(),
    }))
    .toSorted((x, y) => (x.sections[0] < y.sections[0] ? -1 : 1));

class Student {
  constructor(
    readonly planner: Planner,
    /** Courses that are given in the term. */
    readonly courses: CourseCode[],
  ) {}

  get plan() {
    return this.planner.plan;
  }

  /** One of the classes on the calendar. */
  private aClass(n: number) {
    const { timetable, snapshots } = this.plan;
    const classes = Object.keys(timetable).flatMap((code) =>
      sectionsOf(timetable, snapshots, code)
        .filter((s) => s.meetings.length > 0)
        .map(({ type, id }) => ({ code, type, id })),
    );
    return pick(classes, n);
  }

  /** Drops a class at a second place: what made room at the first one is where it was, if it can. */
  private async dragOn({ a, b, c }: Action): Promise<void> {
    const dragged = this.aClass(a);
    if (!dragged || !this.planner.store.getState().results) return;
    const { code, type } = dragged;
    const { timetable: before, snapshots } = this.plan;
    // oxlint-disable-next-line typescript/dot-notation -- private
    const homes = homesIn(before, this.planner["homes"]);
    const first = pick(await this.planner.places(code, type), b);
    if (!first) return;
    await this.planner.take(code, first.swap, type);
    const second = pick(await this.planner.places(code, type), c);
    if (!second) return;
    await this.planner.take(code, second.swap, type);
    const { timetable: after } = this.plan;
    const asBefore = { ...before, [code]: after[code] };
    if (!isClear(asBefore, snapshots)) return;
    if (!isNearer(homes, code, after, before)) expect(after).toEqual(asBefore);
  }

  /** Drops a class somewhere else. Nothing may move that was not announced. */
  private async drag({ a, b }: Action, andBack: boolean): Promise<void> {
    const dragged = this.aClass(a);
    if (!dragged || !this.planner.store.getState().results) return;
    const { code, type, id } = dragged;
    const before = this.plan.timetable;
    // oxlint-disable-next-line typescript/dot-notation -- private
    const homes = homesIn(before, this.planner["homes"]);
    const places = await this.planner.places(code, type);
    const place = pick(places, b);
    if (!place) return;
    await this.planner.take(code, place.swap, type);
    const after = this.plan.timetable;
    expect(after[code][type]).toBe(place.sections[0].id);
    const moved = Object.keys(before).filter(
      (other) => other !== code && JSON.stringify(before[other]) !== JSON.stringify(after[other]),
    );
    expect(moved.toSorted()).toEqual(place.swap.moves.toSorted());

    // A course that had to make room can be put back too, and then the first one makes room.
    for (const other of moved) {
      const { snapshots } = this.plan;
      const old = sectionsOf(before, snapshots, other).filter(
        (s) => s.meetings.length > 0 && after[other][s.type] !== s.id,
      );
      for (const { type: t, id: was, meetings } of old) {
        const now = snapshots[other].sections.find((s) => s.type === t && s.id === after[other][t]);
        if (JSON.stringify(now?.meetings) === JSON.stringify(meetings)) continue;
        // oxlint-disable-next-line no-await-in-loop -- one after the other
        const ways = await this.planner.places(other, t);
        const has = ways.some((way) => way.sections.some((s) => s.id === was));
        expect(has, `${other} ${t} ${was} can go back`).toBe(true);
      }
    }

    if (!andBack) return;
    const back = (await this.planner.places(code, type)).find(({ sections }) =>
      sections.some((s) => s.id === id),
    );
    expect(back, `${code} ${type} ${id} can go back`).toBeDefined();
    await this.planner.take(code, back!.swap, type);
    if (isNearer(homes, code, this.plan.timetable, before)) return;
    expect(this.plan.timetable).toEqual(before);
    const again = offered(await this.planner.places(code, type));
    expect(again.map((o) => o.takes)).toEqual(offered(places).map((o) => o.takes));
    for (const [i, { moves }] of offered(places).entries()) {
      expect(again[i].moves.length).toBeLessThanOrEqual(moves.length);
    }
  }

  async do(action: Action): Promise<void> {
    const { a, b, c } = action;
    const { planner, plan } = this;
    const mine = pick(plan.courses, a);
    const other = pick(this.courses, b)!;
    const block = (): Block => {
      const start = 480 + (b % 24) * 30;
      return { day: a % 5, start, end: start + 30 * (1 + (c % 6)) };
    };
    switch (action.what) {
      case "add":
        await planner.add(other);
        // What does not fit is mostly taken away again.
        return planner.store.getState().problem && c % 4 > 0 ? planner.undo() : undefined;
      case "remove":
        return mine ? planner.remove(mine) : undefined;
      case "never":
        return mine ? planner.never(mine) : undefined;
      case "exchange":
        return mine && !plan.courses.includes(other) ? planner.exchange(mine, other) : undefined;
      case "drag":
      case "drag back":
        return this.drag(action, action.what === "drag back");
      case "drag on":
        return this.dragOn(action);
      case "block":
        return planner.block([...plan.blocked, block()]);
      case "move block":
        return planner.block(plan.blocked.map((old, i) => (i === 0 ? block() : old)));
      case "undo":
        return planner.undo();
      case "redo":
        return planner.redo();
      case "show": {
        const { results } = planner.store.getState();
        return results ? planner.show(a % results.timetables.length) : undefined;
      }
      case "prefer":
        return planner.prefer(
          [{ daysOff: [a % 5] }, { daysOff: [] }, { includeFull: b % 2 > 0 }][c % 3],
        );
      case "unpin":
        return planner.unpin(mine);
      case "clear":
        return planner.clear();
    }
  }

  /** What has to be true at any moment. */
  check(): void {
    const { status, results, problem } = this.planner.store.getState();
    const { courses, colors, timetable, pins, blocked, snapshots } = this.plan;
    expect(status).toBe("idle");
    expect(new Set(courses).size).toBe(courses.length);
    expect(Object.keys(colors).toSorted()).toEqual(courses.toSorted());
    for (const code of Object.keys(pins)) expect(courses).toContain(code);
    if (courses.length > 0) expect(results === null).toBe(problem !== null);
    if (!results) return;
    expect(Object.keys(timetable).toSorted()).toEqual(courses.toSorted());
    expect(results.timetables[results.at]).toEqual(timetable);
    expect(isClear(timetable, snapshots), "classes overlap").toBe(true);
    for (const code of courses) {
      const sections = sectionsOf(timetable, snapshots, code);
      // One of each type, all of which exist.
      expect(sections).toHaveLength(Object.keys(timetable[code]).length);
      const isBlocked = sections.some((s) =>
        s.meetings.some(([day, start, end]) =>
          blocked.some((b) => b.day === day && b.start < end && start < b.end),
        ),
      );
      expect(isBlocked, `${code} is at a blocked time`).toBe(false);
    }
  }
}

/** Undoes everything, then does it all again: each step is exactly what it was. */
async function checkHistory({ planner }: Student): Promise<void> {
  const now = () => {
    const { preferences } = planner.store.getState();
    return structuredClone({ plan: planner.plan, preferences });
  };
  const seen = [now()];
  while (planner.store.getState().past.length > 0) {
    const { plan, preferences } = planner.store.getState().past.at(-1)!;
    const before = structuredClone({ plan, preferences });
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    await planner.undo();
    expect(now()).toEqual(before);
    seen.push(now());
  }
  seen.pop();
  while (seen.length > 0) {
    // oxlint-disable-next-line no-await-in-loop
    await planner.redo();
    expect(now()).toEqual(seen.pop());
  }
}

/** The courses given in a term, and those that have a class at more than one time. */
async function coursesOf(data: SchoolData, term: string) {
  const files = await Promise.all([...data.subjects.keys()].map((s) => data.sections(term, s)));
  const given = files.flatMap((file) => file.courses);
  const hasChoice = ({ sections }: (typeof given)[number]) => {
    const times = new Set(sections.map((s) => `${s.type} ${JSON.stringify(s.meetings)}`));
    return times.size > new Set(sections.map((s) => s.type)).size;
  };
  return {
    all: given.map((c) => c.code),
    open: given.filter(hasChoice).map((c) => c.code),
  };
}

const schools: SchoolId[] = ["uottawa", "carleton"];
const terms = schools.flatMap((school) => {
  const [index] = globSync(`${school}/index.*.json`, { cwd: root });
  if (!index) return [];
  const data = new SchoolData(read(index), async (file) => read(file));
  return data.index.terms.filter((t) => t.folder).map(({ id }) => ({ school, term: id, data }));
});

describe.skipIf(terms.length === 0)("real courses", () => {
  it.each(terms)(
    "stay in order whatever the student does: $school $term",
    async ({ school, term, data }) => {
      const { all, open } = await coursesOf(data, term);
      const near = (n: number) => [
        ...Array.from({ length: 9 }, (_, i) => pick(open, n + i * 2)!),
        ...Array.from({ length: 3 }, (_, i) => pick(all, n + i * 5)!),
      ];
      const run = fc.asyncProperty(
        fc.array(fc.nat(), { minLength: 1, maxLength: 3 }),
        fc.array(action, { minLength: 5, maxLength: 25 }),
        async (groups, actions) => {
          const planner = new Planner({
            school,
            data: () => Promise.resolve(data),
            arranger: () => Promise.resolve(new Arranger(createEngine(wasm))),
          });
          await planner.start();
          await planner.chooseTerm(term);
          const student = new Student(planner, groups.flatMap(near));
          for (const code of student.courses.slice(0, 7)) {
            // oxlint-disable-next-line no-await-in-loop
            await planner.add(code);
            // oxlint-disable-next-line no-await-in-loop
            if (planner.store.getState().problem) await planner.undo();
          }
          for (const next of actions) {
            // oxlint-disable-next-line no-await-in-loop
            await student.do(next);
            student.check();
          }
          await checkHistory(student);
        },
      );
      await fc.assert(run, { numRuns, ...(seed && { seed }) });
    },
    300_000,
  );
});
