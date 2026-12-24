import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mergeSchedules } from "./merge.ts";
import { mutate, seededRandom } from "../../../schedules/testUtils.ts";
import { parseSearchResultsHtml } from "./parse.ts";
import type { CourseSchedule } from "../../../schedules/types.ts";

const fixtureDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "__fixtures__");
const readFixture = (name: string) => readFileSync(path.join(fixtureDir, name), "utf-8");
const subjectSearchItiHtml = readFixture("subject-search-ITI.html");
/** Courses cut out of several real pages; the online search found two of them. */
const classSearchHtml = readFixture("class-search.html");
const onlineSearchHtml = readFixture("class-search-online.html");

function findSection(schedules: CourseSchedule[], courseCode: string, sectionCode: string) {
  const course = schedules.find((s) => s.courseCode === courseCode);
  const sections = Object.values(course?.components ?? {}).flat();
  const section = sections.find((s) => s.sectionCode === sectionCode);
  if (!section) throw new Error(`${courseCode} ${sectionCode} not found`);
  return section;
}

describe("parseSearchResultsHtml", () => {
  it("parses every course in a subject-level (multi-course) response", () => {
    const schedules = parseSearchResultsHtml(subjectSearchItiHtml, false);
    expect(schedules.map((s) => s.courseCode)).toEqual(["ITI 1120", "ITI 1520"]);
  });

  it("associates each course with its own title, components and sections", () => {
    const schedules = parseSearchResultsHtml(subjectSearchItiHtml, false);
    const byCode = new Map(schedules.map((s) => [s.courseCode, s]));

    const iti1120 = byCode.get("ITI 1120");
    expect(iti1120).toBeDefined();
    expect(iti1120!.subject).toBe("ITI");
    expect(iti1120!.catalogNumber).toBe("1120");
    expect(iti1120!.title).toBe("Introduction to Computing I");
    expect(Object.keys(iti1120!.components).sort()).toEqual(["LAB", "LEC"]);
    expect(iti1120!.components.LEC.length).toBe(4);
    expect(iti1120!.components.LAB.length).toBe(16);

    const iti1520 = byCode.get("ITI 1520");
    expect(iti1520).toBeDefined();
    expect(iti1520!.title).toBe("Introduction à l'informatique I");
    // Distinct course → distinct section counts, proving tables are not bled across courses.
    expect(iti1520!.components.LEC.length).toBe(3);
    expect(iti1520!.components.LAB.length).toBe(10);
  });

  it("parses meeting times for sections", () => {
    const schedules = parseSearchResultsHtml(subjectSearchItiHtml, false);
    const iti1120 = schedules.find((s) => s.courseCode === "ITI 1120")!;
    const lecA00 = iti1120.components.LEC.find((s) => s.sectionCode === "A00");
    expect(lecA00).toBeDefined();
    expect(lecA00!.component).toBe("LEC");
    expect(lecA00!.times.length).toBeGreaterThan(0);
    for (const t of lecA00!.times) {
      expect(["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]).toContain(t.day);
      expect(t.endMinutes).toBeGreaterThan(t.startMinutes);
      expect(t.virtual).toBe(false);
    }
  });

  it("marks sections virtual when the virtual flag is set", () => {
    const schedules = parseSearchResultsHtml(subjectSearchItiHtml, true);
    const allTimes = schedules
      .flatMap((s) => Object.values(s.components))
      .flat()
      .flatMap((sec) => sec.times);
    expect(allTimes.length).toBeGreaterThan(0);
    expect(allTimes.every((t) => t.virtual === true)).toBe(true);
  });

  it("returns an empty array for a response with no course headers", () => {
    expect(parseSearchResultsHtml("<html><body>nothing here</body></html>", false)).toEqual([]);
  });
});

describe("section details", () => {
  const schedules = parseSearchResultsHtml(classSearchHtml);

  it("cleans titles", () => {
    // From "… Studies (+1 combined)" and "Topics in Ancient History  I (+2 combined)".
    expect(schedules.map((s) => s.title)).toEqual([
      "Experiential Learning in Interdisciplinary Studies",
      "Essentials of Human Anatomy and Physiology I",
      "Topics in Ancient History I",
      "Ancient History Seminar",
      "Physiopathologie pour infirmières et infirmiers praticiens (Partie 1 de 2)",
    ]);
  });

  it("reads the topic", () => {
    expect(findSection(schedules, "AHL 3150", "A00").topic).toBe("Art & Science of Wellbeing");
    expect(findSection(schedules, "ANP 1111", "A00").topic).toBeUndefined();
  });

  it("keeps one of each repeated meeting", () => {
    const { times } = findSection(schedules, "AHL 3150", "A00");
    expect(times.map((t) => [t.day, t.meetingDates?.[0]])).toEqual([
      ["Fr", "2026-10-16"],
      ["Sa", "2026-10-17"],
      ["Su", "2026-10-18"],
    ]);
  });

  it("puts co-instructors on the right meeting and lists everyone", () => {
    // Two meetings, three lines: Joanne Savory, Katalin Toth, Staff.
    const section = findSection(schedules, "ANP 1111", "B00");
    expect(section.times.map((t) => t.instructor)).toEqual(["Joanne Savory", "Staff"]);
    expect(section.instructors).toEqual(["Joanne Savory", "Katalin Toth"]);
  });

  it("keeps the instructor and dates of a section without class times", () => {
    expect(findSection(schedules, "CLA 4150", "B00")).toMatchObject({
      times: [],
      instructors: ["John Serrati"],
      dates: ["2026-09-09", "2026-12-09"],
    });
    expect(findSection(schedules, "CLA 4150", "A00").dates).toBeUndefined();
  });
});

describe("mergeSchedules", () => {
  const merged = mergeSchedules([
    parseSearchResultsHtml(classSearchHtml, false),
    parseSearchResultsHtml(onlineSearchHtml, true),
  ]);

  it("marks every meeting of an online section, also when they share a day and time", () => {
    const section = findSection(merged, "NSG 57501", "NP00");
    expect(section.online).toBe(true);
    expect(section.times).toHaveLength(6);
    expect(section.times.every((t) => t.virtual)).toBe(true);
  });

  it("marks online sections without class times", () => {
    expect(findSection(merged, "CLA 4150", "B00").online).toBe(true);
    expect(findSection(merged, "CLA 4150", "A00").online).toBeUndefined();
  });

  it("adds courses and sections only one search found", () => {
    const [first, second] = parseSearchResultsHtml(subjectSearchItiHtml);
    const part = { ...first, components: { LAB: first.components.LAB.slice(0, 2) } };
    const joined = mergeSchedules([[part], [first, second]]);
    expect(joined.map((s) => s.courseCode)).toEqual(["ITI 1120", "ITI 1520"]);
    expect(joined[0].components.LAB).toHaveLength(16);
    expect(joined[0].components.LEC).toHaveLength(4);
  });
});

describe("broken HTML", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    return () => vi.restoreAllMocks();
  });

  it("never throws", () => {
    const random = seededRandom(1);
    for (let i = 0; i < 400; i++) {
      let html = classSearchHtml;
      for (let n = random(5); n >= 0; n--) html = mutate(html, random);
      expect(() => parseSearchResultsHtml(html)).not.toThrow();
    }
  });

  it("does not lose or change the sections next to a broken one", () => {
    const sectionsOf = (html: string) =>
      parseSearchResultsHtml(html).flatMap((course) =>
        Object.values(course.components)
          .flat()
          .map((s) => JSON.stringify([course.courseCode, s])),
      );
    const all = sectionsOf(classSearchHtml);
    const parts = classSearchHtml.split(/(?=<tr id='trSSR_CLSRCH_MTG1)/);
    expect(parts).toHaveLength(all.length + 1);

    const random = seededRandom(2);
    for (let i = 0; i < 400; i++) {
      const broken = random(all.length);
      // Stop before the next course heading, which belongs to the sections after it.
      const [row, ...rest] = parts[broken + 1].split(/(?=<\/table>)/);
      const html = parts
        .map((part, n) => (n === broken + 1 ? mutate(row, random) + rest.join("") : part))
        .join("");
      const found = sectionsOf(html);
      for (const [n, section] of all.entries()) {
        if (n !== broken) expect(found).toContain(section);
      }
    }
  });
});
