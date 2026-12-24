import { describe, expect, it } from "vitest";

import { parseDates } from "./dates.ts";

const FIXTURE = `
  <table>
    <tr><td>FALL TERM 2026</td><td></td></tr>
    <tr><td>September 9, 2026</td><td>Fall term begins. Fall classes begin.</td></tr>
    <tr><td>October 12, 2026</td><td>Statutory holiday. University closed.</td></tr>
    <tr><td>December 11, 2026</td><td>Fall term ends. Last day of fall classes.</td></tr>
    <tr><td>WINTER TERM 2027</td><td></td></tr>
    <tr><td>January 6, 2027</td><td>Winter term begins. Winter classes begin.</td></tr>
    <tr><td>April 12-24, 2027</td><td>Final examinations in winter term courses will be held.</td></tr>
  </table>
`;

describe("parseDates", () => {
  it("builds important-dates data from the CourseLeaf academic year table", () => {
    const data = parseDates(FIXTURE);

    expect(data.locale).toBe("en");
    expect(data.terms.map((term) => term.label)).toEqual(["Fall 2026", "Winter 2027"]);
    expect(data.terms[0]).toMatchObject({
      sourceId: "carleton-fall-2026",
      termId: "202630",
      season: "fall",
      year: 2026,
      termInterval: { startDate: "2026-09-01", endDate: "2026-12-31" },
      courseInterval: { startDate: "2026-09-09", endDate: "2026-12-11" },
    });
    expect(data.terms[0]!.sections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ category: "overview" }),
        expect.objectContaining({ category: "breaks" }),
      ]),
    );
    expect(
      data.terms[1]!.sections.find((section) => section.category === "grades_exams")?.groups[0]
        ?.items[0],
    ).toMatchObject({
      dateText: "April 12-24, 2027",
      interval: { startDate: "2027-04-12", endDate: "2027-04-24" },
      effect: "deadline",
    });
  });

  const items = (rows: string) =>
    parseDates(`<table><tr><td>FALL TERM 2026</td></tr>${rows}</table>`)
      .terms.flatMap((t) => t.sections)
      .filter((s) => s.category !== "overview")
      .flatMap((s) => s.groups[0]!.items);

  it("reads two weekends in one cell, and ends in another month", () => {
    const found = items(`
      <tr><th>Date</th><th>Activity</th></tr>
      <tr><td>October 31-November 1, November 7-8, 2026</td><td>Final examinations.</td></tr>
      <tr><td>December 24, 2026 at noon through January 1, 2027 inclusive</td><td>University closed.</td></tr>
    `);
    expect(found.map((i) => [i.interval?.startDate, i.interval?.endDate])).toEqual([
      ["2026-10-31", "2026-11-01"],
      ["2026-11-07", "2026-11-08"],
      ["2026-12-24", "2027-01-01"],
    ]);
  });

  it("finds the holiday that a make-up day is for", () => {
    const found = items(`
      <tr><td>September 7, 2026</td><td>Statutory holiday. University closed.</td></tr>
      <tr><td>October 12, 2026</td><td>Statutory holiday. University closed.</td></tr>
      <tr><td>December 11, 2026</td><td>Classes follow a Monday schedule.</td></tr>
    `);
    expect(found.at(-1)).toMatchObject({
      effect: "schedule_replacement",
      replacement: {
        cancelledDate: "2026-10-12",
        replacementDate: "2026-12-11",
        sourceDay: "Mo",
      },
    });
  });
});
