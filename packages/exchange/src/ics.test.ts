import fc from "fast-check";
import { describe, expect, test } from "vitest";
import type { ImportantDate, Meeting, Section, Term } from "@uoplan/data/schema";
import { datesToCalendar, toCalendar } from "./ics.ts";
import type { CalendarCourse } from "./ics.ts";

const winter: Term = {
  id: "2271",
  season: "winter",
  year: 2027,
  firstMonday: "2027-01-04",
  weeks: 16,
  starts: "2027-01-11",
  ends: "2027-04-14",
  breaks: [
    { from: "2027-02-14", to: "2027-02-20", name: "Reading week", nameFr: "Semaine d’étude" },
    { from: "2027-03-26", to: "2027-03-29", name: "Easter", nameFr: "Pâques" },
  ],
  // Tuesday April 13 follows the timetable of Friday March 26.
  makeups: [{ cancelled: "2027-03-26", heldOn: "2027-04-13", day: 4 }],
  folder: "",
};
const ALL_TERM = 0b111_1111_1111_1110;
const now = new Date("2027-01-01T12:00:00Z");

const courseWith = (...meetings: Meeting[]): CalendarCourse => ({
  code: "CSI 2110",
  title: "Data Structures, and Algorithms; é",
  sections: [{ id: "A00", type: "LEC", meetings, professors: [3] }],
  people: { 3: ["Ada Lovelace"] },
});
const calendarOf = (term: Term, ...meetings: Meeting[]) =>
  toCalendar({ name: "Winter", term, courses: [courseWith(...meetings)], locale: "en", now });

// --- A tiny calendar reader, written apart from the code it checks ----------

type Fields = Record<string, string>;

function readEvents(ics: string): Fields[] {
  const events: Fields[] = [];
  for (const line of ics.replaceAll("\r\n ", "").split("\r\n")) {
    const colon = line.indexOf(":");
    const name = line.slice(0, colon).split(";")[0];
    if (line === "BEGIN:VEVENT") events.push({});
    else if (events.length > 0) events.at(-1)![name] = line.slice(colon + 1);
  }
  return events;
}

const toDate = (stamp: string) =>
  new Date(Date.UTC(+stamp.slice(0, 4), +stamp.slice(4, 6) - 1, +stamp.slice(6, 8)));
const toIso = (date: Date) => date.toISOString().slice(0, 10);

function expand(event: Fields): string[] {
  const rule = Object.fromEntries((event.RRULE ?? "").split(";").map((part) => part.split("=")));
  const skipped = new Set(event.EXDATE?.split(","));
  const time = event.DTSTART.slice(8);
  const dates: string[] = [];
  const date = toDate(event.DTSTART);
  for (let n = 0; n < Number(rule.COUNT ?? 1); n++) {
    const iso = toIso(date);
    if (!skipped.delete(iso.replaceAll("-", "") + time)) dates.push(iso);
    date.setUTCDate(date.getUTCDate() + 7 * Number(rule.INTERVAL ?? 1));
  }
  expect(skipped, "every exception matches an occurrence").toEqual(new Set());
  return dates;
}

const heldDates = (ics: string): string[] => readEvents(ics).flatMap(expand).sort();

/** Walks the term day by day. */
function expectedDates([day, , , weeks]: Meeting, term: Term): string[] {
  const dates: string[] = [];
  const date = new Date(term.firstMonday);
  for (let n = 0; n < 32 * 7; n++, date.setUTCDate(date.getUTCDate() + 1)) {
    if (n % 7 !== day || Math.floor(weeks / 2 ** Math.floor(n / 7)) % 2 === 0) continue;
    const iso = toIso(date);
    const moved = term.makeups.filter((m) => m.cancelled === iso);
    if (moved.length > 0) dates.push(...moved.map((m) => m.heldOn));
    else if (term.makeups.some((m) => m.heldOn === iso)) continue;
    else if (!term.breaks.some((b) => iso >= b.from && iso <= b.to)) dates.push(iso);
  }
  return dates.sort();
}

describe("timetable", () => {
  test("a weekly class skips the breaks", () => {
    const [event, ...others] = readEvents(calendarOf(winter, [0, 600, 680, ALL_TERM]));
    expect(others).toEqual([]);
    expect(event).toMatchObject({
      UID: "2271-CSI2110-LEC-A00-0-600-680-0@uoplan.party",
      DTSTAMP: "20270101T120000Z",
      DTSTART: "20270111T100000",
      DTEND: "20270111T112000",
      RRULE: "FREQ=WEEKLY;COUNT=14",
      EXDATE: "20270215T100000,20270329T100000",
      SUMMARY: "CSI 2110 LEC",
      DESCRIPTION: String.raw`Data Structures\, and Algorithms\; é\nLEC A00\nAda Lovelace`,
    });
  });

  test("a cancelled day's classes move, and replace those of the day they move to", () => {
    const friday = heldDates(calendarOf(winter, [4, 600, 680, ALL_TERM]));
    expect(friday).not.toContain("2027-03-26");
    expect(friday).toContain("2027-04-13");
    expect(heldDates(calendarOf(winter, [1, 600, 680, ALL_TERM]))).not.toContain("2027-04-13");
  });

  test("a class every other week", () => {
    const [event] = readEvents(calendarOf(winter, [2, 600, 680, 0b10101000]));
    expect(event.RRULE).toBe("FREQ=WEEKLY;INTERVAL=2;COUNT=3");
    expect(event.EXDATE).toBeUndefined();
  });

  test("a single class does not repeat, and one held only on a break is gone", () => {
    expect(readEvents(calendarOf(winter, [0, 600, 680, 0b10]))[0].RRULE).toBeUndefined();
    expect(readEvents(calendarOf(winter, [0, 600, 680, 1 << 6]))).toEqual([]);
  });

  test("online classes say so in the student's language", () => {
    const courses = [courseWith([0, 600, 680, 2, 1])];
    const ics = toCalendar({ name: "Hiver", term: winter, courses, locale: "fr", now });
    expect(readEvents(ics)[0].LOCATION).toBe("En ligne");
  });

  test("the dates are exactly the ones held, whatever the weeks, breaks and makeups", () => {
    const day = fc.integer({ min: 0, max: 200 }).map((n) => {
      const date = new Date(winter.firstMonday);
      date.setUTCDate(date.getUTCDate() + n);
      return toIso(date);
    });
    const breaks = fc.array(
      fc.tuple(day, day).map(([a, b]) => ({
        from: a < b ? a : b,
        to: a < b ? b : a,
        name: "",
        nameFr: "",
      })),
      { maxLength: 3 },
    );
    const makeups = fc.uniqueArray(
      fc.record({ cancelled: day, heldOn: day }).map((m) => ({
        ...m,
        day: (toDate(m.cancelled.replaceAll("-", "")).getUTCDay() + 6) % 7,
      })),
      { maxLength: 3, selector: (m) => m.cancelled },
    );
    const meeting = fc.tuple(
      fc.integer({ min: 0, max: 6 }),
      fc.integer({ min: 0, max: 700 }),
      fc.integer({ min: 701, max: 1439 }),
      fc.integer({ min: 1, max: 2 ** 32 - 1 }),
    );
    fc.assert(
      fc.property(breaks, makeups, meeting, (breaks, makeups, meeting) => {
        const term = { ...winter, breaks, makeups };
        const ics = calendarOf(term, meeting);
        expect(heldDates(ics)).toEqual(expectedDates(meeting, term));
        const uids = readEvents(ics).map((event) => event.UID);
        expect(new Set(uids).size).toBe(uids.length);
      }),
    );
  });
});

test("lines are short, end in CRLF, and give the text back", () => {
  fc.assert(
    fc.property(fc.string({ unit: "grapheme", maxLength: 300 }), (title) => {
      const course = { ...courseWith([0, 600, 680, 2]), title: `x${title}` };
      const ics = toCalendar({ name: title, term: winter, courses: [course], locale: "en", now });
      expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
      expect(ics.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
      for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
      const [{ DESCRIPTION }] = readEvents(ics);
      const text = DESCRIPTION.replaceAll(/\\(.)/g, (_, c: string) => (c === "n" ? "\n" : c));
      expect(text).toBe(`x${title}\nLEC A00\nAda Lovelace`);
    }),
  );
});

test("sections without times add nothing", () => {
  const thesis: Section = { id: "A00", type: "REC", meetings: [] };
  const courses = [{ ...courseWith(), sections: [thesis] }];
  const ics = toCalendar({ name: "", term: winter, courses, locale: "en", now });
  expect(readEvents(ics)).toEqual([]);
});

test("important dates last whole days, the last one included", () => {
  const date = (more: Partial<ImportantDate>): ImportantDate => ({
    id: "winter-2027:breaks:0",
    topic: "Reading week. No classes.",
    text: "February 14 to 20",
    category: "breaks",
    effect: "no_classes",
    ...more,
  });
  const dates = [
    date({ from: "2027-02-14", to: "2027-02-20" }),
    date({ id: "due", topic: "Last day to drop", from: "2027-02-28", effect: "deadline" }),
    date({ from: "2027-01-01", to: "2027-04-30", effect: "structural" }),
    date({}),
  ];
  const events = readEvents(datesToCalendar(dates, { name: "Dates", now }));
  expect(events).toHaveLength(2);
  expect(events[0]).toMatchObject({
    DTSTART: "20270214",
    DTEND: "20270221",
    SUMMARY: "Reading week",
    DESCRIPTION: String.raw`Reading week. No classes.\nFebruary 14 to 20`,
  });
  expect(events[1]).toMatchObject({ DTSTART: "20270228", DTEND: "20270301" });
});
