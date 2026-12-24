import type { ProfessorRow } from "@uoplan/data/schema";
import { expect, test } from "vitest";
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
