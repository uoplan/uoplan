import type { Course } from "@uoplan/data";
import { beforeAll, expect, it, vi } from "vitest";
import type * as Filters from "./filters.ts";

// The school is read from the address.
vi.stubGlobal("location", { pathname: "/explore" });
vi.stubGlobal("document", { documentElement: {} });
let filters: typeof Filters;
beforeAll(async () => {
  filters = await import("./filters.ts");
});

const course = (number: string, more: Partial<Course> = {}): Course => ({
  code: `CSI ${number}`,
  subject: "CSI",
  number,
  title: "",
  credits: 3,
  terms: ["2271"],
  online: [],
  average: 700,
  students: 100,
  survey: 400,
  aliases: [],
  retired: false,
  ...more,
});

it("filters by what a course is", () => {
  const { passes } = filters;
  expect(passes(course("2110"), {})).toBe(true);
  expect(passes(course("2110"), { levels: [2], language: "en", term: "2271", credits: 3 })).toBe(
    true,
  );
  expect(passes(course("2510"), { language: "en" })).toBe(false);
  expect(passes(course("7110"), { levels: [3, 5] })).toBe(true);
  expect(passes(course("1110"), { levels: [3, 4] })).toBe(false);
  expect(passes(course("2110"), { term: "2269" })).toBe(false);
  expect(passes(course("2110"), { highGrades: true })).toBe(false);
  const online = course("2110", { terms: ["2269", "2271"], online: ["2271"] });
  expect(passes(online, { online: true })).toBe(true);
  expect(passes(online, { online: true, term: "2271" })).toBe(true);
  expect(passes(online, { online: true, term: "2269" })).toBe(false);
  expect(passes(course("2110"), { online: true })).toBe(false);
});

it("keeps levels in the address", () => {
  expect(filters.levelAddress([4, 3, 6, 8])).toBe("3,4,5");
  expect(filters.levelAddress([])).toBeUndefined();
  expect(filters.levelsIn("3,4")).toEqual([3, 4]);
  expect(filters.levelsIn("x,9")).toBeUndefined();
  expect(filters.levelsIn("")).toBeUndefined();
});

it("sorts, with averages of few students last", () => {
  const few = course("1", { average: 1000, students: 2 });
  const low = course("2", { average: 500 });
  const high = course("3", { average: 900, survey: 100 });
  expect(filters.sorted([few, low, high], "grades")).toEqual([high, low, few]);
  expect(filters.sorted([high, low], "rating")).toEqual([low, high]);
});

it("knows whether anything is set, and the usual credits", () => {
  expect(filters.isFiltering({ fits: false, levels: undefined })).toBe(false);
  expect(filters.isFiltering({ levels: [1] })).toBe(true);
  const list = [6, 3, 3, 1, 6, 3, 0, 0, 0, 0].map((credits) => course("1", { credits }));
  expect(filters.usualCredits(list, 2)).toEqual([3, 6]);
});
