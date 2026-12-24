import type { Section } from "@uoplan/data/schema";
import { expect, it } from "vitest";
import { sectionRows } from "./sectionRows.ts";

const section = (id: string, type: string, groups?: number[]): Section => ({
  id,
  type,
  meetings: [],
  ...(groups && { groups }),
});
const read = (sections: Section[]) =>
  sectionRows(sections).map(({ main, others }) => [
    main.id,
    ...others.map(({ type, choices }) => `${type} ${choices.map((s) => s.id).join(" ")}`),
  ]);

it("puts labs beside their lecture", () => {
  const sections = [
    section("A01", "LAB", [1]),
    section("A00", "LEC", [1]),
    section("B00", "LEC", [2]),
    section("B01", "LAB", [2]),
    section("T01", "TUT"),
  ];
  expect(read(sections)).toEqual([
    ["A00", "LAB A01", "TUT T01"],
    ["B00", "LAB B01", "TUT T01"],
  ]);
});

it("lists the only type of a course without lectures", () => {
  expect(read([section("A00", "SEM"), section("B00", "SEM")])).toEqual([["A00"], ["B00"]]);
  expect(read([])).toEqual([]);
});
