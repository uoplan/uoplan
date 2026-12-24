import { describe, expect, it } from "vitest";
import { joinSameNames } from "./ratemyprofessors.ts";

const professor = (name: string, legacyId: number, rating: number | null, numRatings: number) => ({
  id: String(legacyId),
  legacyId,
  name,
  rating,
  numRatings,
});

describe("joinSameNames", () => {
  it("weighs ratings by their number, and sorts by name", () => {
    expect(
      joinSameNames([
        professor("John Smith", 2, 4, 3),
        professor("Ann Lee", 5, null, 0),
        professor("john smith", 1, 2, 1),
        professor("Ann Lee", 4, 3, 2),
      ]),
    ).toEqual([professor("Ann Lee", 5, 3, 2), professor("John Smith", 2, 3.5, 4)]);
  });
});
