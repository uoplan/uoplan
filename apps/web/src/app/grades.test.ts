import { expect, it } from "vitest";
import { passedShare, reachedByMost } from "./grades.ts";

// 2 A+, 5 A, 1 B and 2 F.
const counts = [2, 5, 0, 0, 1, 0, 0, 0, 0, 0, 2];

it("knows who passed", () => {
  expect(passedShare(counts)).toBeCloseTo(0.8);
  expect(passedShare([3, 1])).toBe(1);
  expect(passedShare([])).toBe(0);
});

it("finds the grade most students reach", () => {
  expect(reachedByMost(counts)).toBe("A");
  expect(reachedByMost([])).toBeUndefined();
});
