import type { Requirement } from "@uoplan/degree";
import { describe, expect, it } from "vitest";
import { arrange, places, singleCourses, tidyTitle } from "./requirementText.ts";

const requirement = (more: Partial<Requirement>): Requirement => ({
  id: "p/0",
  title: "",
  kind: "courses",
  credits: 3,
  done: 0,
  planned: 0,
  complete: false,
  courses: [],
  needs: [],
  children: [],
  ...more,
});
const single = (code: string) =>
  requirement({ id: code, needs: [{ id: code, credits: 3, courses: [code], filters: [] }] });

describe("tidyTitle", () => {
  it.each([
    ["6 optional course units in communication (CMN)", "Communication (CMN)"],
    [
      "27 course units of non-computing, non mathematics courses",
      "Non-computing, non mathematics courses",
    ],
    ["1. 1.0 credit in: Foundations", "Foundations"],
    ["6 crédits de cours au choix", "Cours au choix"],
    ["3 course units from:", ""],
    ["1. 5.0 credits in:", ""],
    ["a. 1.0 credit in Natural Science electives", "Natural Science electives"],
    ["A. Credits Included in the Major CGPA (16.5 credits)", "Credits Included in the Major CGPA"],
    ["First Year: Civil Law (33 units)", "First Year: Civil Law"],
    ["One option from the following:", "One option from the following"],
    ["A) 4.5 credits in:", ""],
    ["ii. 1.0 credit in:", ""],
    ["Performance: 3.0 credits in", "Performance"],
    ["Free electives.", "Free electives"],
    ["Note: ask the B.A. office.", "Ask the B.A. office"],
    ["MUSI, satisfying:", "MUSI"],
    [
      "The Introduction to Disciplines requirement must be met through the successful completion of:",
      "Introduction to Disciplines",
    ],
  ])("%s", (title, tidy) => expect(tidyTitle(title)).toBe(tidy));
});

describe("arrange", () => {
  const either = requirement({ kind: "one", children: [single("MAT 1141"), single("MAT 1341")] });
  const list = requirement({ title: "3 course units from:" });
  const check = requirement({ kind: "check", title: "5. Pass the language test", complete: true });

  it("puts single courses together and notes at the end", () =>
    expect(arrange([check, single("A 1"), list, either])).toEqual({
      required: [single("A 1"), either],
      others: [list],
      checks: ["Pass the language test"],
    }));
  it("looks inside a heading over everything", () =>
    expect(
      arrange([
        requirement({ kind: "all", title: "Requirements:", children: [list, single("A 1")] }),
      ]).others,
    ).toEqual([list]));
  it("leaves out parts that have no name", () =>
    expect(
      arrange([requirement({ kind: "all", title: "2. 6 units:", children: [single("A 1")] }), list])
        .required,
    ).toEqual([single("A 1")]));
  it("names the courses to choose between", () =>
    expect(singleCourses(either)).toEqual(["MAT 1141", "MAT 1341"]));
  it("offers only the chosen option as a place", () =>
    expect(places([{ ...either, chosen: 1 }]).map((r) => r.id)).toEqual(["MAT 1341"]));
});
