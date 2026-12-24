import type { ProfessorRow } from "@uoplan/data/schema";
import { expect, test } from "vitest";
import { findProfessor, professorSlug, searchProfessors } from "./professors.ts";

const row = (name: string, aliases: string[] = [], profiles: number[] = []): ProfessorRow => [
  name,
  0,
  0,
  0,
  0,
  [],
  aliases,
  profiles,
];
const professors: ProfessorRow[] = [
  row("Zoé Anne O'Brien", ["Zoe Brien"], [1807712]),
  row("Sam Lee"),
  ["Sam Lee", 0, 0, 0, 0, [], [], [], "sam-lee-2"],
];

test("an address is the name, unless two people share it", () => {
  expect(professors.map(professorSlug)).toEqual(["zoe-anne-o-brien", "sam-lee", "sam-lee-2"]);
});

test("old addresses still find the professor", () => {
  const find = (address: string) => findProfessor(professors, address);
  expect(find("sam-lee-2")).toBe(2);
  expect(find("zoe-brien")).toBe(0);
  expect(find("1807712")).toBe(0);
  expect(find("Zoé O'Brien")).toBe(0);
  expect(find("nobody-here")).toBeUndefined();
  expect(find("")).toBeUndefined();
});

test("a search needs a word of the name for every word typed, and puts the best known first", () => {
  const known: ProfessorRow[] = [
    row("Sam Lee"),
    ["Samuel Leeds", 40, 12, 0, 0, []],
    row("Lea Sun"),
  ];
  const find = (typed: string) => searchProfessors(known, typed).map(([name]) => name);
  expect(find("lee sam")).toEqual(["Samuel Leeds", "Sam Lee"]);
  expect(find("léa")).toEqual(["Lea Sun"]);
  expect(find(" ")).toEqual([]);
});
