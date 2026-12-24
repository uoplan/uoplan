import { describe, expect, it } from "vitest";

import { parseCourseSearch } from "./parseCourseSearch.ts";
import { toSchedulesData } from "./toSchedulesData.ts";
import { readFixture } from "./testUtils.ts";

describe("toSchedulesData", () => {
  it("groups Carleton sections into the shared SchedulesData shape", () => {
    const sections = parseCourseSearch(readFixture("course-search.202630.COMP.html")).filter(
      (section) => ["31054", "31055", "31056", "31057"].includes(section.crn),
    );
    const data = toSchedulesData("202630", sections);

    expect(data.termId).toBe("202630");
    expect(data.totalCourses).toBe(1);
    expect(data.totalWithSchedules).toBe(1);
    expect(data.schedules).toHaveLength(1);
    expect(data.schedules[0]).toMatchObject({
      subject: "COMP",
      catalogNumber: "1005",
      courseCode: "COMP 1005",
      title: "Introduc to Computer Science I",
      timeZone: "America/Toronto",
    });
    expect(Object.keys(data.schedules[0]!.components).sort()).toEqual(["LEC", "TUT"]);
    expect(data.schedules[0]!.components.LEC[0]).toMatchObject({
      section: "A-LEC",
      sectionCode: "A",
      component: "LEC",
      session: null,
      status: "open",
    });
    expect(data.schedules[0]!.components.LEC[0]!.times).toEqual([
      {
        day: "Mo",
        startMinutes: 515,
        endMinutes: 595,
        virtual: false,
        instructor: "Robert Collier",
        meetingDates: ["2026-09-09", "2026-12-11"],
      },
      {
        day: "We",
        startMinutes: 515,
        endMinutes: 595,
        virtual: false,
        instructor: "Robert Collier",
        meetingDates: ["2026-09-09", "2026-12-11"],
      },
    ]);
    expect(data.schedules[0]!.components.TUT[0]!.times).toEqual([]);
  });
});

describe("section details", () => {
  const data = toSchedulesData(
    "202710",
    parseCourseSearch(readFixture("course-search.202710.mixed.html")),
  );
  const byCrn = new Map(
    data.schedules
      .flatMap((course) => Object.values(course.components).flat())
      .map((section) => [section.crn, section]),
  );
  const section = (crn: string) => byCrn.get(crn)!;

  it("maps every status", () => {
    expect(section("10298").status).toBe("open");
    expect(section("10045").status).toBe("waitlist");
    expect(section("10054").status).toBe("full");
    expect(section("31348").status).toBe("closed");
  });

  it("keeps instructor, dates and online for sections without class times", () => {
    expect(section("10064")).toMatchObject({
      times: [],
      online: true,
      instructors: ["Aboubakar Sanogo"],
      dates: ["2027-01-06", "2027-04-09"],
      note: "Section Type - ONLINE UNSCHEDULED",
    });
  });

  it("leaves out what a section does not have", () => {
    const plain = JSON.parse(JSON.stringify(section("10054"))) as object;
    expect(Object.keys(plain)).toEqual([
      "section",
      "sectionCode",
      "component",
      "session",
      "times",
      "status",
      "crn",
      "links",
      "note",
    ]);
  });

  it("lists the sections to register in together", () => {
    expect(section("10851").links).toEqual([
      ["ATU"],
      ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "G1"],
    ]);
  });

  it("gives each schedule type its own code", () => {
    expect(section("10054").component).toBe("DGD");
    expect(section("10467").component).toBe("CAP");
    expect(section("10766").component).toBe("CMP");
    const [first] = parseCourseSearch(readFixture("course-search.202710.mixed.html"));
    const unknown = toSchedulesData("202710", [{ ...first!, scheduleType: "Field Trip" }]);
    expect(Object.keys(unknown.schedules[0]!.components)).toEqual(["FIELD_TRIP"]);
  });

  it("uses section titles as topics when a course has several", () => {
    expect(section("11179").topic).toBe("Gen AI and Lrg Language Models");
    expect(section("11180").topic).toBe("Detail Augmentation & Synth");
    expect(section("10298").topic).toBeUndefined();
  });
});
