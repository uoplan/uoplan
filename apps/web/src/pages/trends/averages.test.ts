import type { TrendsFile } from "@uoplan/data/schema";
import { expect, test } from "vitest";
import {
  extremes,
  rankSubjects,
  schoolAverages,
  stayedUpSince2020,
  subjectAverages,
} from "./averages.ts";

const trends: TrendsFile = {
  terms: ["2191", "2195", "2199", "2209"],
  school: [[0, 0, 0, 100], [100], [0, 0, 0, 100], [0, 100]],
  subjects: {
    MAT: [
      [600, 50],
      [900, 50],
      [700, 150],
      [800, 5],
    ],
  },
  surveys: {},
};

test("summers and tiny groups are left out", () => {
  expect(schoolAverages(trends, "regular").map((a) => a.average)).toEqual([700, 700, 900]);
  expect(schoolAverages(trends, "summer").map((a) => a.term)).toEqual(["2195"]);
  expect(subjectAverages(trends, "MAT", "regular").map((a) => a.term)).toEqual(["2191", "2199"]);
  expect(subjectAverages(trends, "XYZ", "regular")).toEqual([]);
});

test("ranks by the average over the period", () => {
  expect(rankSubjects(trends, "winter")).toEqual([{ of: "MAT", average: 600, students: 50 }]);
});

test("the highest and lowest never overlap", () => {
  const ranking = [5, 9, 7, 1].map((n) => ({
    of: n,
    average: n * 100,
    students: n === 1 ? 2 : 90,
  }));
  const { highest, lowest } = extremes(ranking, 50);
  expect(highest.map((r) => r.of)).toEqual([9]);
  expect(lowest.map((r) => r.of)).toEqual([5]);
});

test("notices whether grades came back down", () => {
  const year = (term: string, average: number) => ({ term, average, students: 100 });
  const jumped = [year("2191", 680), year("2201", 780), year("2221", 700)];
  expect(stayedUpSince2020(jumped)).toBe(true);
  expect(stayedUpSince2020([...jumped, year("2231", 670)])).toBe(false);
  expect(stayedUpSince2020([year("2201", 780)])).toBe(false);
});
