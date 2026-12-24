import { describe, expect, it } from "vitest";

import { mutate, seededRandom } from "../../../schedules/mutate.testUtils.ts";
import { parseAlsoRegisterIn, parseCourseSearch } from "./parseCourseSearch.ts";
import { readFixture } from "./testUtils.ts";

describe("parseAlsoRegisterIn", () => {
  it("parses a single required linked section", () => {
    expect(parseAlsoRegisterIn("COMP 1005 A1", "COMP 1005")).toEqual([["A1"]]);
  });

  it("splits alternatives on or, and required groups on and", () => {
    expect(parseAlsoRegisterIn("CHEM 1001 A1 or A2 or G1 and CHEM 1001 ATU", "CHEM 1001")).toEqual([
      ["A1", "A2", "G1"],
      ["ATU"],
    ]);
  });

  it("names the course when it is another one", () => {
    expect(parseAlsoRegisterIn("MATH 0005 A1 or A2", "MATH 1005")).toEqual([
      ["MATH 0005 A1", "MATH 0005 A2"],
    ]);
  });

  it("returns nothing for an empty text", () => {
    expect(parseAlsoRegisterIn("", "COMP 1005")).toEqual([]);
  });
});

describe("parseCourseSearch", () => {
  it("parses primary rows, details, links, and online/TBA sections", () => {
    const sections = parseCourseSearch(readFixture("course-search.202630.COMP.html"));

    expect(sections).toHaveLength(146);
    expect(sections[0]).toMatchObject({
      crn: "31054",
      courseCode: "COMP 1005",
      subject: "COMP",
      catalogNumber: "1005",
      section: "A",
      title: "Introduc to Computer Science I",
      credits: 0.5,
      scheduleType: "Lecture",
      status: "Open",
      instructor: "Robert Collier",
      detailUrl: "bwysched.p_display_course?wsea_code=EXT&term_code=202630&disp=26061541&crn=31054",
      online: false, // "MIX OF IN-PERSON AND ONLINE SECTION"
    });
    expect(sections[0]!.meetings).toEqual([
      {
        days: ["Mo", "We"],
        startMinutes: 515,
        endMinutes: 595,
        startDate: "2026-09-09",
        endDate: "2026-12-11",
      },
    ]);
    expect(sections[0]!.links).toEqual([["A1"]]);

    const tutorial = sections.find((section) => section.crn === "31055");
    expect(tutorial).toMatchObject({ section: "A1", credits: 0, scheduleType: "Tutorial" });
    expect(tutorial!.meetings).toEqual([
      {
        days: [],
        startMinutes: null,
        endMinutes: null,
        startDate: "2026-09-09",
        endDate: "2026-12-11",
      },
    ]);
  });

  it("keeps full sections that do not have a select checkbox", () => {
    const sections = parseCourseSearch(readFixture("course-search.202630.MATH.html"));
    const full = sections.find((section) => section.crn === "33061");

    expect(full).toMatchObject({
      courseCode: "MATH 1004",
      section: "A",
      status: "Full, No Waitlist",
      instructor: "Angelo Mingarelli",
    });
  });

  it("parses complex Chemistry linked-section rules", () => {
    const sections = parseCourseSearch(readFixture("course-search.202630.CHEM.html"));
    const chem1001A = sections.find((section) => section.crn === "30831");

    expect(chem1001A!.links).toEqual([["A1", "A2", "A3", "A4", "A5", "A6", "A7", "G1"], ["ATU"]]);
  });

  it("preserves cross-registered campus information", () => {
    const sections = parseCourseSearch(readFixture("course-search.202630.SYSC.html"));

    expect(
      sections.some((section) =>
        section.sectionInformation?.includes("Campus: University of Ottawa"),
      ),
    ).toBe(true);
  });

  it("keeps the sections after an unclosed link", () => {
    const sections = parseCourseSearch(readFixture("course-search.202720.unclosed-link.html"));
    expect(sections.map((s) => s.section)).toEqual(["S", "S01", "S02"]);
    expect(sections[0]!.sectionInformation).toContain("Midterm and Final exam IN-PERSON");
  });

  it("reads online from the section type, not from other mentions of online", () => {
    const sections = parseCourseSearch(readFixture("course-search.202710.mixed.html"));
    const online = (crn: string) => sections.find((s) => s.crn === crn)!.online;
    expect(online("10365")).toBe(true); // "Section Type - Online Unscheduled Section …"
    expect(online("10298")).toBe(false); // in person, with an online questionnaire
    expect(online("10440")).toBe(false); // "Section Type -Mix of In-person and Online"
  });
});

describe("broken HTML", () => {
  const html = readFixture("course-search.202710.mixed.html");

  it("never throws", () => {
    const random = seededRandom(1);
    for (let i = 0; i < 300; i++) {
      let broken = html;
      for (let n = random(5); n >= 0; n--) broken = mutate(broken, random);
      expect(() => parseCourseSearch(broken)).not.toThrow();
    }
  });

  it("does not lose or change the sections next to a broken one", () => {
    const all = parseCourseSearch(html);
    // Sections end with an empty row.
    const parts = html.split(/(?<=<td colspan="\d+">&nbsp;<\/td>\s*<\/tr>)/);
    expect(parts).toHaveLength(all.length + 1);

    const random = seededRandom(2);
    for (let i = 0; i < 300; i++) {
      const broken = random(all.length);
      const damaged = parts.map((part, n) => (n === broken ? mutate(part, random) : part)).join("");
      const found = parseCourseSearch(damaged).map((section) => JSON.stringify(section));
      for (const [n, section] of all.entries()) {
        if (n !== broken) expect(found).toContain(JSON.stringify(section));
      }
    }
  });
});
