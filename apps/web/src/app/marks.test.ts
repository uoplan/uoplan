import type { SurveyRow } from "@uoplan/data/schema";
import { expect, test } from "vitest";
import { byTerm, surveyAverage, topicAverages, weighted } from "./marks.ts";
import { pastTerm, termPosition } from "./pastTerm.ts";

test("larger groups count for more in an average", () => {
  expect(
    weighted([
      [800, 30],
      [600, 10],
    ]),
  ).toBe(750);
  expect(weighted([])).toBe(0);
});

const workload = Array.from({ length: 16 }, (_, i) => (i === 0 ? 400 : i === 15 ? 100 : 0));
const surveys: SurveyRow[] = [
  ["2191", 4, 10, 20, workload],
  ["2189", 4, 30, 50, [500]],
];

test("survey averages leave out the workload and questions not asked", () => {
  expect(surveyAverage(surveys)).toBe(475);
  expect(topicAverages(surveys)).toEqual([
    ["teaching", 475],
    ["workload", 100],
  ]);
  expect(surveyAverage([])).toBe(0);
});

test("rows are grouped by term, oldest first", () => {
  expect(byTerm(surveys).map(([term]) => term)).toEqual(["2189", "2191"]);
});

test("reads the terms of both schools", () => {
  expect(pastTerm("2189")).toEqual({ season: "fall", year: 2018 });
  expect(pastTerm("202710")).toEqual({ season: "winter", year: 2027 });
  expect(termPosition("2181")).toBe(2018);
});
