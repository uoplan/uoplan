import { expect, test } from "vitest";
import { scaleSteps, smoothPath } from "./curve.ts";

test("the line passes through every spot and stays flat at a peak", () => {
  const path = smoothPath([
    { x: 0, y: 10 },
    { x: 30, y: 0 },
    { x: 60, y: 10 },
  ]);
  expect(path).toBe("M0 10C10 6.7 20 0 30 0C40 0 50 6.7 60 10");
});

test("the scale has whole steps around the values, at least two", () => {
  expect(scaleSteps([6.8, 7.8], 10)).toEqual([6, 7, 8]);
  expect(scaleSteps([7.1, 7.4], 10)).toEqual([7, 8, 9]);
  expect(scaleSteps([9.5, 10], 10)).toEqual([8, 9, 10]);
  expect(scaleSteps([4.2, 7.9], 10)).toEqual([4, 5, 6, 7, 8]);
});
