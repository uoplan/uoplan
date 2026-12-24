import { emptyPlan } from "@uoplan/planner";
import type { Degree } from "@uoplan/planner";
import type { Term } from "@uoplan/data/schema";
import { describe, expect, it } from "vitest";
import { countToward, passTerm, planLater, studiedCourses, termCards } from "./studied.ts";
import { compareTerms, isOver, keyOfId, nextTerm } from "./termKeys.ts";

const degree: Degree = {
  programs: ["p"],
  year: 2025,
  passed: [{ code: "ITI 1120", when: "2025 fall" }, { code: "MAT 1341" }],
  later: { "2027 fall": ["CSI 3105"], "2027 winter": ["ITI 1120"] },
  assigned: {},
  immersion: false,
};
const term = { id: "2269", season: "fall", year: 2026 } as Term;
const plans = { "2269": { ...emptyPlan, courses: ["CSI 2101"], colors: { "CSI 2101": 2 } } };
const courses = studiedCourses({ plans, terms: [term], degree });

describe("terms", () => {
  it("orders them", () =>
    expect(["2026 fall", "2026 winter", "2026 summer"].sort(compareTerms)).toEqual([
      "2026 winter",
      "2026 summer",
      "2026 fall",
    ]));
  it("skips summers", () =>
    expect(["2026 fall", "2026 winter", "2026 summer"].map(nextTerm)).toEqual([
      "2027 winter",
      "2026 fall",
      "2026 fall",
    ]));
  it("reads a transcript's numbers", () => expect(keyOfId("2269")).toBe("2026 fall"));
  it("knows when classes are over", () => {
    expect(isOver("2026 fall", new Date("2026-12-24"))).toBe(true);
    expect(isOver("2027 winter", new Date("2026-12-24"))).toBe(false);
  });
});

describe("studiedCourses", () => {
  it("counts each course once, as passed when it is", () =>
    expect(courses.map((c) => [c.code, c.from])).toEqual([
      ["ITI 1120", "passed"],
      ["MAT 1341", "passed"],
      ["CSI 2101", "timetable"],
      ["CSI 3105", "later"],
    ]));
});

describe("termCards", () => {
  const cards = termCards(courses, "2027 winter", new Date("2026-12-24"));
  it("shows each term and one more to fill", () =>
    expect(cards.map((c) => [c.key, c.state, c.isOver])).toEqual([
      [undefined, "done", false],
      ["2025 fall", "done", false],
      ["2026 fall", "current", true],
      ["2027 winter", "next", false],
      ["2027 fall", "later", false],
      ["2028 winter", "later", false],
    ]));
  it("starts with the term being planned", () =>
    expect(termCards([], "2027 winter", new Date()).map((c) => c.key)).toEqual([
      "2027 winter",
      "2027 fall",
      "2028 winter",
    ]));
});

describe("changes", () => {
  it("forgets a term without courses", () =>
    expect(Object.keys(planLater(degree, "2027 fall", []).later)).toEqual(["2027 winter"]));
  it("moves a course and lets go of it again", () => {
    const moved = countToward(degree, "ITI 1120", "p/3");
    expect(moved.assigned).toEqual({ "ITI 1120": "p/3" });
    expect(countToward(moved, "ITI 1120", null).assigned).toEqual({});
  });
  it("marks a term's courses as passed", () => {
    const now = passTerm(
      degree,
      "2026 fall",
      courses.filter((c) => c.term === "2026 fall"),
    );
    expect(now.passed.at(-1)).toEqual({ code: "CSI 2101", when: "2026 fall" });
  });
});
