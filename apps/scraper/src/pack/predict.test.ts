import { describe, expect, it } from "vitest";
import { guessTeachers, pastTeachers } from "./predict.ts";
import type { SourceGrades, SourceSchedule, SourceSection } from "./source.ts";

type Past = [name: string | undefined, termId: number, legacyId?: number];

const grades = (...past: Past[]): SourceGrades[] => [
  {
    code: "CSI 2110",
    sections: past.map(([name, termId, legacyId]) => ({ name, termId, legacyId, section: "A00" })),
  },
];

function section(instructor: string | null, day = "Mo", startMinutes = 600): SourceSection {
  const time = { day, startMinutes, endMinutes: startMinutes + 90, instructor };
  return { section: "A00", sectionCode: "A00", component: "LEC", times: [time] };
}

function schedule(termId: string, courses: Record<string, SourceSection[]>): SourceSchedule {
  return {
    termId,
    schedules: Object.entries(courses).map(([courseCode, LEC]) => ({
      courseCode,
      components: { LEC },
    })),
  };
}

/** The guesses for a section of CSI 2110 in Winter 2027, on Monday from 10:00 to 11:30. */
function guess(past: SourceGrades[], others: SourceSection[] = [], before: SourceSchedule[] = []) {
  const open = section("Staff");
  const now = schedule("2271", { "MAT 1320": others, "CSI 2110": [open] });
  return guessTeachers(now, pastTeachers(past, before))
    .get(open)
    ?.map((g) => g.name);
}

describe("guessTeachers", () => {
  it("only guesses for sections without an instructor", () => {
    const known = section("Grace Hopper");
    const open = section(null, "Tu");
    const past = pastTeachers(grades(["Ada Lovelace", 2261, 1]), []);
    const guesses = guessTeachers(schedule("2271", { "CSI 2110": [known, open] }), past);
    expect([...guesses]).toEqual([[open, [{ name: "Ada Lovelace", legacyId: 1 }]]]);
  });

  it("leaves out who last taught the course over eight years ago", () => {
    expect(guess(grades(["Recent", 2191], ["Old", 2189]))).toEqual(["Recent"]);
  });

  it("puts the latest first, and names four at most", () => {
    const past = grades(["C", 2241], ["E", 2221], ["A", 2261], ["D", 2231], ["B", 2251]);
    expect(guess(past)).toEqual(["A", "B", "C", "D"]);
  });

  it("leaves out who has another class at the time", () => {
    const past = grades(["Busy", 2261], ["Free", 2261]);
    expect(guess(past, [section("Busy", "Mo", 660)])).toEqual(["Free"]);
    expect(guess(past, [section("Busy", "Mo", 690)])).toEqual(["Busy"]);
  });

  it("prefers who teaches this term", () => {
    expect(guess(grades(["Away", 2261], ["Here", 2251]), [section("Here", "Fr")])).toEqual([
      "Here",
    ]);
  });

  it("joins the names of grades and timetables, and prefers the accents", () => {
    const before = [schedule("2269", { "CSI 2110": [section("Frederic Cote")] })];
    expect(guess(grades(["Frédéric Côté", 2251]), [], before)).toEqual(["Frédéric Côté"]);
    expect(guess([], [], before)).toEqual(["Frederic Cote"]);
  });

  it("never guesses nobody", () => {
    expect(guess(grades(["TBA", 2261], [undefined, 2261]))).toBeUndefined();
  });
});
