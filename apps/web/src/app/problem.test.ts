import type { Problem } from "@uoplan/planner";
import { expect, it } from "vitest";
import { explainProblem } from "./problem.ts";

const NONE: Problem = { missing: [], conflicts: [], drop: [], remove: [] };
const preferences = {
  priorities: [],
  earliest: 600,
  daysOff: [0, 4],
  includeFull: false,
  never: [],
};
const term = { id: "2271", season: "winter", year: 2027 } as const;

const explain = (problem: Partial<Problem>, language: "en" | "fr" = "en") => {
  const plain = (words: string) => words.replaceAll("\u00A0", " ");
  const { reasons, fixes, label } = explainProblem(
    language,
    { ...NONE, ...problem },
    preferences,
    term,
  );
  return { reasons: reasons.map(plain), fixes: fixes.map((f) => plain(f.title)), label };
};

it("names two courses that overlap, when, and what to remove", () => {
  const problem = {
    conflicts: [{ courses: ["A 1", "B 2"], rules: [], at: { day: 0, start: 600, end: 680 } }],
    remove: [["B 2"], ["A 1"]],
  };
  expect(explain(problem)).toEqual({
    reasons: ["A 1 and B 2 always overlap, Monday 10:00–11:20"],
    label: "Removing one course is enough",
    fixes: ["Remove B 2", "Remove A 1"],
  });
  expect(explain(problem, "fr").reasons).toEqual([
    "A 1 et B 2 se chevauchent toujours, lundi 10:00–11:20",
  ]);
});

it("puts courses with the same trouble on one line", () => {
  const alone = (code: string) => ({ courses: [code], rules: ["earliest" as const], at: null });
  expect(
    explain({ conflicts: [alone("A 1"), alone("B 2")], drop: [["earliest", "daysOff"]] }),
  ).toEqual({
    reasons: ["A 1 and B 2 always have a class before 10:00"],
    label: null,
    fixes: ["Allow classes before 10:00 and allow classes on Monday and Friday"],
  });
});

it("offers no preference while a course has no classes at all", () => {
  expect(
    explain({
      missing: ["Z 9"],
      conflicts: [{ courses: ["A 1"], rules: ["includeFull"], at: null }],
      drop: [["includeFull"]],
      remove: [["Z 9", "A 1"]],
    }),
  ).toEqual({
    reasons: ["Z 9: no classes in Winter 2027", "A 1 is full"],
    label: null,
    fixes: ["Remove Z 9 and A 1"],
  });
});
