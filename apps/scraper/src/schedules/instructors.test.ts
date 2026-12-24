import { describe, expect, it } from "vitest";
import { assignInstructors, realInstructors } from "./instructors.ts";

describe("assignInstructors", () => {
  it("pairs names with meetings one to one", () => {
    expect(assignInstructors(["A", "Staff"], 2)).toEqual(["A", "Staff"]);
  });

  it("gives co-instructors of a single meeting to that meeting", () => {
    expect(assignInstructors(["A", "B", "C"], 1)).toEqual(["A"]);
  });

  it("cuts a repeated list into one block per meeting", () => {
    expect(assignInstructors(["A", "B", "A", "B", "A", "B"], 3)).toEqual(["A", "A", "A"]);
  });

  it("knows that Staff teaches alone", () => {
    expect(assignInstructors(["A", "B", "Staff"], 2)).toEqual(["A", "Staff"]);
    expect(assignInstructors(["Staff", "A", "B"], 2)).toEqual(["Staff", "A"]);
  });

  it("does not guess when the list can be cut in several ways", () => {
    // Either A | B C D, A B | C D or A B C | D: B and C could teach the first or the second.
    expect(assignInstructors(["A", "B", "C", "D"], 2)).toEqual(["A", "D"]);
    expect(assignInstructors(["A", "B", "C", "D"], 3)).toEqual(["A", null, "D"]);
  });

  it("gives nobody when there are fewer names than meetings", () => {
    expect(assignInstructors(["A"], 2)).toEqual([null, null]);
    expect(assignInstructors([], 0)).toEqual([]);
  });
});

describe("realInstructors", () => {
  it("drops repeats and placeholders", () => {
    expect(realInstructors(["B", "Staff", "A", "B", "TBD", ""])).toEqual(["B", "A"]);
    expect(realInstructors(["Staff", "TBA"])).toBeUndefined();
  });
});
