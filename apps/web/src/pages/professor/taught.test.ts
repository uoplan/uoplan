import type { ProfessorRow } from "@uoplan/data/schema";
import { expect, test } from "vitest";
import { termGrades } from "../../app/marks.ts";
import { colleagues, subjectsOf } from "./taught.ts";

const row = (name: string, students: number, courses: string[]): ProfessorRow => [
  name,
  0,
  0,
  0,
  students,
  courses,
];

test("colleagues share the most courses, then have the most students", () => {
  const professors = [
    row("Me", 5, ["CSI 2110", "CSI 3131"]),
    row("One", 900, ["CSI 2110"]),
    row("Both", 10, ["CSI 2110", "CSI 3131"]),
    row("None", 999, ["MAT 1320"]),
    row("Fewer", 20, ["CSI 3131"]),
  ];
  expect(colleagues(professors, 0).map(([name]) => name)).toEqual(["Both", "One", "Fewer"]);
});

test("the most common subject comes first", () => {
  expect(subjectsOf(["ADM 1100", "CSI 2110", "CSI 3131"])).toEqual(["CSI", "ADM"]);
});

test("sections of a term are added up, oldest term first, without terms that have no grades", () => {
  const terms = termGrades([
    ["2239", [1], [3, 1]],
    ["2229", [1], [2]],
    ["2239", [1, 2], [1, 0, 4]],
    ["2249", [1], []],
  ]);
  expect(terms.map(({ term, counts }) => [term, counts.slice(0, 3)])).toEqual([
    ["2229", [2, 0, 0]],
    ["2239", [4, 1, 4]],
  ]);
});
