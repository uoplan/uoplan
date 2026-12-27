import { readFileSync } from "node:fs";
import type { SchoolData } from "@uoplan/data";
import type { IndexFile, Meeting, Section, SectionCourse, Term } from "@uoplan/data/schema";
import { createEngine } from "@uoplan/engine";
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { Arranger } from "./engine.ts";
import { defaultTerm, merged, Planner } from "./planner.ts";

const wasm = new WebAssembly.Module(
  readFileSync(new URL("../../engine/engine.wasm", import.meta.url)),
);

const term: Term = {
  id: "2271",
  season: "winter",
  year: 2027,
  firstMonday: "2027-01-11",
  weeks: 14,
  starts: "2027-01-11",
  ends: "2027-04-14",
  breaks: [],
  makeups: [],
  folder: "sections/2271.x",
};
const fall: Term = { ...term, id: "2269", season: "fall", year: 2026, starts: "2026-09-08" };

const at = (day: number, hour: number): Meeting => [day, hour * 60, hour * 60 + 80, 0x3fff];
const lecture = (id: string, ...meetings: Meeting[]): Section => ({ id, type: "LEC", meetings });

/** CSI 2110 has three sections; MAT 1348 A clashes with CSI 2110 A. */
const sections = (): Record<string, SectionCourse[]> => ({
  CSI: [
    {
      code: "CSI 2110",
      sections: [lecture("A00", at(0, 10)), lecture("B00", at(1, 13)), lecture("C00", at(2, 16))],
    },
    { code: "CSI 2132", sections: [lecture("A00", at(1, 13))] },
  ],
  MAT: [{ code: "MAT 1348", sections: [lecture("A00", at(0, 10), at(3, 10))] }],
});

let files: Record<string, SectionCourse[]>;
let kept: Map<string, string>;
let requests: string[];

function planner(): Planner {
  const course = (code: string) => ({ code, title: code, credits: 3 });
  const codes = Object.values(files).flatMap((list) => list.map((c) => c.code));
  // Only what the planner touches; the data package has its own tests.
  const data = {
    index: { terms: [fall, term] } as IndexFile,
    course: (code: string) => (codes.includes(code) ? course(code) : undefined),
    sections: (_: string, subject: string) => {
      requests.push(subject);
      return Promise.resolve({ people: {}, courses: files[subject] ?? [] });
    },
  } as unknown as SchoolData;
  return new Planner({
    school: "uottawa",
    data: () => Promise.resolve(data),
    arranger: () => Promise.resolve(new Arranger(createEngine(wasm))),
    storage: {
      getItem: (k) => kept.get(k) ?? null,
      setItem: (k, v) => void kept.set(k, v),
    },
  });
}

async function started(...courses: string[]): Promise<Planner> {
  const p = planner();
  await p.start();
  await p.chooseTerm("2271");
  for (const code of courses) await p.add(code);
  return p;
}

beforeEach(() => {
  files = sections();
  kept = new Map();
  requests = [];
});

describe("Planner", () => {
  it("adds courses, loading each subject once", async () => {
    const p = await started("CSI 2110", "MAT 1348", "CSI 2132");
    expect(p.plan.timetable).toEqual({
      "CSI 2110": { LEC: "C00" },
      "MAT 1348": { LEC: "A00" },
      "CSI 2132": { LEC: "A00" },
    });
    expect(requests.toSorted()).toEqual(["CSI", "MAT"]);
    expect(p.store.getState()).toMatchObject({ status: "idle", results: { at: 0, total: 1 } });
  });

  it("remembers the plan and draws it without any data", async () => {
    await started("CSI 2110");
    const later = planner();
    expect(later.plan.courses).toEqual(["CSI 2110"]);
    expect(later.plan.snapshots["CSI 2110"].sections).toHaveLength(3);
    expect(later.store.getState().terms).toHaveLength(2);
  });

  it("keeps the timetable shown when it comes back", async () => {
    const p = await started("CSI 2110");
    p.show(2);
    const shown = p.plan.timetable;
    const later = planner();
    await later.start();
    expect(later.plan.timetable).toEqual(shown);
    expect(later.store.getState().changed).toEqual([]);
  });

  it("says which courses changed since last time", async () => {
    const p = await started("CSI 2110", "CSI 2132");
    const chosen = p.plan.timetable["CSI 2110"].LEC;
    const moved = files.CSI[0].sections.find((s) => s.id === chosen)!;
    moved.meetings = [at(4, 9)];
    const later = planner();
    await later.start();
    expect(later.store.getState().changed).toEqual(["CSI 2110"]);
  });

  it("removes, and brings back exactly what was there", async () => {
    const p = await started("CSI 2110", "MAT 1348");
    const before = p.plan;
    await p.remove("MAT 1348");
    expect(p.plan.courses).toEqual(["CSI 2110"]);
    expect(p.plan.timetable["CSI 2110"]).toEqual(before.timetable["CSI 2110"]);
    await p.undo();
    expect(p.plan).toEqual(before);
  });

  it("keeps each course's colour when another goes", async () => {
    const p = await started("CSI 2110", "MAT 1348", "CSI 2132");
    expect(p.plan.colors).toEqual({ "CSI 2110": 0, "MAT 1348": 1, "CSI 2132": 2 });
    await p.remove("MAT 1348");
    expect(p.plan.colors).toEqual({ "CSI 2110": 0, "CSI 2132": 2 });
    await p.add("MAT 1348");
    expect(p.plan.colors["MAT 1348"]).toBe(1);
  });

  it("stops suggesting a course until that is undone", async () => {
    const p = await started("CSI 2110");
    await p.never("CSI 2110");
    expect(p.plan.courses).toEqual([]);
    expect(p.store.getState().preferences.never).toEqual(["CSI 2110"]);
    await p.undo();
    expect(p.store.getState().preferences.never).toEqual([]);
    expect(p.plan.courses).toEqual(["CSI 2110"]);
  });

  it("takes a swap and keeps to it", async () => {
    const p = await started("CSI 2110");
    const other = (await p.swaps("CSI 2110")).find((s) => s.sections.LEC === "B00")!;
    await p.take("CSI 2110", other);
    expect(p.plan.timetable["CSI 2110"]).toEqual({ LEC: "B00" });
    await p.prefer({ daysOff: [2] });
    expect(p.plan.timetable["CSI 2110"]).toEqual({ LEC: "B00" });
  });

  it("explains a plan that cannot work, and keeps the last timetable", async () => {
    const p = await started("CSI 2132");
    await p.block([{ day: 1, start: 13 * 60, end: 14 * 60 }]);
    const { problem, results } = p.store.getState();
    expect(results).toBeNull();
    expect(problem?.drop).toEqual([["blocked"]]);
    await p.allow(["blocked"]);
    expect(p.plan.blocked).toEqual([]);
    expect(p.store.getState().problem).toBeNull();
  });

  it("removes several courses at once, and brings them back", async () => {
    const p = await started("CSI 2132", "CSI 2110", "MAT 1348");
    await p.remove("CSI 2132", "MAT 1348");
    expect(p.plan.courses).toEqual(["CSI 2110"]);
    await p.undo();
    expect(p.plan.courses).toEqual(["CSI 2132", "CSI 2110", "MAT 1348"]);
  });

  it("tells which courses fit", async () => {
    const p = await started("CSI 2132");
    const fits = await p.fitting(["MAT 1348", "CSI 2110"]);
    expect(fits.map((f) => f.course).toSorted()).toEqual(["CSI 2110", "MAT 1348"]);
  });

  it("fills a term as one step, moving what is there when it has to", async () => {
    const p = await started("CSI 2110");
    expect(p.plan.timetable["CSI 2110"]).toBeDefined();
    const wanted = ["CSI 2132", "MAT 1348", "ENG 1100"];
    const added = await p.fill(async (courses) => wanted.filter((c) => !courses.includes(c)));
    expect(added).toEqual(["CSI 2132", "MAT 1348"]);
    // The only times of both others are taken by its first two sections.
    expect(p.plan.timetable["CSI 2110"]).toEqual({ LEC: "C00" });
    expect(Object.keys(p.plan.timetable)).toHaveLength(3);
    await p.undo();
    expect(p.plan.courses).toEqual(["CSI 2110"]);
  });

  it("drops what it was filling when the student does something else", async () => {
    const p = await started("CSI 2110");
    const filling = p.fill(async (courses) => (courses.length < 2 ? ["CSI 2132"] : []));
    await p.remove("CSI 2110");
    expect(await filling).toEqual([]);
    expect(p.plan.courses).toEqual([]);
  });

  it("only keeps the answer to the last question", async () => {
    const p = await started();
    await Promise.all([p.add("CSI 2110"), p.add("MAT 1348"), p.remove("CSI 2110")]);
    expect(p.plan.courses).toEqual(["MAT 1348"]);
    expect(Object.keys(p.plan.timetable)).toEqual(["MAT 1348"]);
    expect(p.store.getState().status).toBe("idle");
  });

  it("survives damaged storage", async () => {
    for (const text of ["", "{", "null", "[]", '{"version":99}']) {
      kept.set("uoplan:uottawa", text);
      const p = planner();
      expect(p.plan.courses).toEqual([]);
    }
  });

  it("stays consistent whatever the student does", async () => {
    const code = fc.constantFrom("CSI 2110", "CSI 2132", "MAT 1348", "XXX 1000");
    const action = fc.oneof(
      fc.record({ do: fc.constant("add" as const), code }),
      fc.record({ do: fc.constant("remove" as const), code }),
      fc.record({ do: fc.constant("undo" as const) }),
      fc.record({ do: fc.constant("clear" as const) }),
      fc.record({ do: fc.constant("off" as const), day: fc.nat(4) }),
      fc.record({ do: fc.constant("swap" as const), code }),
    );
    await fc.assert(
      fc.asyncProperty(fc.array(action, { maxLength: 12 }), async (actions) => {
        kept.clear();
        const p = await started();
        for (const a of actions) {
          if (a.do === "add") await p.add(a.code);
          if (a.do === "remove") await p.remove(a.code);
          if (a.do === "undo") await p.undo();
          if (a.do === "clear") await p.clear();
          if (a.do === "off") await p.prefer({ daysOff: [a.day] });
          if (a.do === "swap" && p.plan.timetable[a.code]) {
            const [first] = await p.swaps(a.code);
            if (first) await p.take(a.code, first);
          }
          const { status, results } = p.store.getState();
          expect(status).toBe("idle");
          expect(new Set(p.plan.courses).size).toBe(p.plan.courses.length);
          if (results) {
            expect(Object.keys(p.plan.timetable).toSorted()).toEqual(p.plan.courses.toSorted());
          }
          // What is saved is what is shown.
          expect(planner().plan).toEqual(p.plan);
        }
      }),
      { numRuns: 60 },
    );
  });
});

it("opens on the next term to start", () => {
  const summer: Term = { ...term, id: "2275", season: "summer", starts: "2027-05-03" };
  const now = (iso: string) => defaultTerm([fall, term, summer], new Date(iso));
  expect(now("2026-08-01")).toBe("2269");
  expect(now("2026-12-24")).toBe("2271");
  expect(now("2027-03-01")).toBe("2275");
  expect(now("2028-01-01")).toBe("2275");
});

it("joins blocks that overlap, and no others", () =>
  expect(
    merged([
      { day: 1, start: 600, end: 720 },
      { day: 0, start: 600, end: 660 },
      { day: 1, start: 540, end: 630 },
      { day: 1, start: 720, end: 780 },
    ]),
  ).toEqual([
    { day: 0, start: 600, end: 660 },
    { day: 1, start: 540, end: 720 },
    { day: 1, start: 720, end: 780 },
  ]));
