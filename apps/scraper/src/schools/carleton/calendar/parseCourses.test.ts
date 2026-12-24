import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

import { parseSubjectCourses } from "./parseCourses.ts";

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, "../__fixtures__");

describe("parseSubjectCourses", () => {
  it("parses CourseLeaf course blocks with aliases and prerequisites", async () => {
    const html = await readFile(join(fixtures, "calendar.courses.COMP.html"), "utf8");
    const courses = parseSubjectCourses(html);

    expect(courses.length).toBeGreaterThan(70);
    const course = courses.find((entry) => entry.code === "COMP 1006");
    expect(course).toMatchObject({
      code: "COMP 1006",
      title: "Introduction to Computer Science II",
      credits: 0.5,
      aliases: ["COMP 1406"],
      prereqText: "COMP 1005 or COMP 1405.",
      prerequisites: {
        type: "or_group",
        children: [
          { type: "course", code: "COMP 1005", text: "COMP 1005" },
          { type: "course", code: "COMP 1405", text: "COMP 1405" },
        ],
      },
    });
    expect(course?.description).toContain("A second course in programming");
  });

  it("parses archived CourseLeaf course pages", async () => {
    const html = await readFile(
      join(fixtures, "calendar.archive-2014-2015.courses.COMP.html"),
      "utf8",
    );
    const courses = parseSubjectCourses(html);

    expect(courses.length).toBeGreaterThan(40);
    expect(courses.some((course) => course.code === "COMP 2401")).toBe(true);
  });
});

describe("parseSubjectCourses line breaks", () => {
  it("keeps sentences separated by <br> apart", () => {
    const courses = parseSubjectCourses(
      `<div class="courseblock"><strong>COMP 1005 [0.5 credit]<br/>Intro</strong><br/>First sentence.<br/>Second.</div>`,
    );
    expect(courses[0].description).toBe("First sentence. Second.");
  });
});

describe("parseSubjectCourses extra lines", () => {
  const read = (...lines: string[]) =>
    parseSubjectCourses(
      `<div class="courseblock"><strong>COMP 1005 [0.5 credit]<br/>Intro</strong><br/>Text.
      <div class="coursedescadditional">${lines.join("<br/>")}</div></div>`,
    )[0];

  it("keeps which courses give no credit beside this one", () => {
    const course = read(
      'Precludes additional credit for <a href="/x">ITEC 1400</a> (no longer offered), SYSC 1005.',
      "Prerequisite(s): MATH 0005.",
    );
    expect(course.precludes).toBe("ITEC 1400 (no longer offered), SYSC 1005.");
    expect(course.prereqText).toBe("MATH 0005.");
    expect(read("Precludes additional credit for None.")).not.toHaveProperty("precludes");
  });

  it.each(["Prerequisite:", "Prerequisites:", "Prerequisite(s):"])(
    "reads the label %s",
    (label) => {
      expect(read(`${label} MATH 0005.`)).toMatchObject({
        prereqText: "MATH 0005.",
        prerequisites: { type: "course", code: "MATH 0005" },
      });
    },
  );
});
