import { describe, expect, it } from "vitest";
import type { SchedulesData } from "../../../schedules/types.ts";
import { addGrades } from "./grades.ts";
import type { GradedCourse } from "./grades.ts";

const GRADES: GradedCourse[] = [
  {
    code: "CSI 2110",
    sections: [
      { name: "Zoé Hopper", termId: 2251, section: "A00", distribution: { "A+": 5, F: 0 } },
      { name: "Zoé Hopper", termId: 2251, section: "B00", distribution: { "A+": 1, F: 2 } },
      { name: "Zoé Hopper", termId: 2239, section: "A00", distribution: { F: 90 } },
      { termId: 2251, section: "C00", distribution: { B: 4 } },
    ],
  },
  { code: "MAT 1341", sections: [] },
];
const ALL = { "A+": 6, F: 92, B: 4 };

function graded(courseCode: string, ...instructors: string[]) {
  const section = {
    section: "A00",
    sectionCode: "A00-LEC",
    component: "LEC",
    times: instructors.map((instructor) => ({ instructor })),
  };
  const data = {
    termId: "2251",
    schedules: [{ courseCode, components: { LEC: [section] } }],
  } as unknown as SchedulesData;
  addGrades(data, GRADES);
  return data.schedules[0].components.LEC[0].distribution;
}

describe("addGrades", () => {
  it("adds up what the instructor gave in the same term, whatever the accents", () => {
    expect(graded("CSI 2110", "ZOE HOPPER", "Zoé Hopper")).toEqual({ "A+": 6, F: 2 });
  });

  it("uses the whole course for others", () => {
    expect(graded("CSI 2110", "Staff")).toEqual(ALL);
    expect(graded("CSI 2110", "Alan Turing")).toEqual(ALL);
    expect(graded("CSI 2110")).toEqual(ALL);
  });

  it("adds nothing to a course without grades", () => {
    expect(graded("MAT 1341", "Zoé Hopper")).toBeUndefined();
    expect(graded("PHY 1121", "Zoé Hopper")).toBeUndefined();
  });
});
