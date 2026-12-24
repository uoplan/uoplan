import type { Meeting, Term } from "@uoplan/data/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { classSlots } from "./calendar.ts";
import { classWeeks, heldIn, patternOf, termWeeks } from "./weeks.ts";

/** Winter 2027: Monday week 0 is January 11, reading week is week 5. */
const term: Term = {
  id: "2271",
  season: "winter",
  year: 2027,
  firstMonday: "2027-01-11",
  weeks: 14,
  starts: "2027-01-11",
  ends: "2027-04-14",
  breaks: [
    { from: "2027-02-14", to: "2027-02-20", name: "Reading week", nameFr: "Relâche" },
    { from: "2027-03-26", to: "2027-03-29", name: "Easter", nameFr: "Pâques" },
  ],
  makeups: [{ cancelled: "2027-03-26", heldOn: "2027-04-13", day: 4 }],
  folder: "",
};
const ALL = 0x3fff;
const weeks = (...list: number[]) => list.reduce((mask, w) => mask | (1 << w), 0);
const monday = (mask: number): Meeting => [0, 600, 680, mask];

describe("patternOf", () => {
  it.each([
    ["every week", ALL, { kind: "weekly" }],
    ["every week, without the break week", ALL & ~weeks(5), { kind: "weekly" }],
    ["odd weeks", weeks(0, 2, 4, 6, 8, 10, 12), { kind: "every2", from: "2027-01-11" }],
    // Monday of week 11 is Easter Monday, so the rhythm is 1, 3, 7, 9, 13.
    ["even weeks", weeks(1, 3, 5, 7, 9, 11, 13), { kind: "every2", from: "2027-01-18" }],
    ["a late start", ALL & ~weeks(0), { kind: "from", date: "2027-01-18" }],
    ["the first half", weeks(0, 1, 2, 3, 4, 5, 6), { kind: "until", date: "2027-02-22" }],
    ["one day", weeks(3), { kind: "dates", dates: ["2027-02-01"] }],
    ["all but one", ALL & ~weeks(3), { kind: "except", dates: ["2027-02-01"] }],
    ["the middle", weeks(2, 3, 4), { kind: "between", from: "2027-01-25", to: "2027-02-08" }],
  ])("%s", (_, mask, pattern) => expect(patternOf(term, monday(mask))).toEqual(pattern));

  it("describes any mask without throwing, and one-off dates exactly", () => {
    fc.assert(
      fc.property(fc.nat(6), fc.integer({ min: 0, max: ALL }), (day, mask) => {
        const meeting: Meeting = [day, 600, 680, mask];
        const pattern = patternOf(term, meeting);
        if (pattern.kind === "dates") {
          expect(pattern.dates).toHaveLength(classWeeks(term, meeting).length);
        }
      }),
    );
  });
});

describe("weeks", () => {
  const friday: Meeting = [4, 600, 680, ALL];
  const facts = termWeeks(term, [friday]);

  it("shows the regular term", () => {
    expect(facts[0].monday).toBe("2027-01-11");
    expect(facts.at(-1)!.monday).toBe("2027-04-12");
    expect(facts[5].breaks[0].name).toBe("Reading week");
  });

  it("moves a cancelled day to its make-up day", () => {
    expect(heldIn(term, facts[10], [friday])).toEqual([]);
    // Classes end on Wednesday April 14, but Tuesday follows the Friday timetable.
    const last = heldIn(term, facts[13], [[4, 600, 680, ALL & ~weeks(13)]]);
    expect(last.map((h) => h.day)).toEqual([1]);
  });

  it("leaves out a make-up day's own classes", () => {
    expect(heldIn(term, facts[12], [[1, 600, 680, ALL]])).toHaveLength(1);
    expect(heldIn(term, facts[13], [[1, 600, 680, ALL]])).toEqual([]);
  });
});

describe("classSlots", () => {
  const snapshot = (...meetings: Meeting[]) => ({
    title: "",
    credits: 3,
    people: {},
    sections: [{ id: "A00", type: "LEC", meetings }],
  });
  const timetable = { "CSI 2110": { LEC: "A00" }, "MAT 1320": { LEC: "A00" } };

  it("puts classes in alternate weeks side by side", () => {
    const slots = classSlots(term, timetable, {
      "CSI 2110": snapshot(monday(weeks(0, 2, 4, 6, 8, 10, 12))),
      "MAT 1320": snapshot(monday(weeks(1, 3, 7, 9, 11, 13)), [1, 600, 680, ALL]),
    });
    expect(slots.map((s) => [s.course, s.day, s.lane, s.lanes])).toEqual([
      ["CSI 2110", 0, 0, 2],
      ["MAT 1320", 0, 1, 2],
      ["MAT 1320", 1, 0, 1],
    ]);
  });

  it("outlines a class that is not held in the week shown", () => {
    const snapshots = { "CSI 2110": snapshot(monday(weeks(0, 2, 4, 6, 8, 10, 12))) };
    const [first, second] = termWeeks(term, []);
    const held = (week: typeof first) => classSlots(term, timetable, snapshots, week)[0].held;
    expect([held(first), held(second)]).toEqual([true, false]);
  });

  it("never lets two classes share a lane at the same time", () => {
    const meeting = fc
      .tuple(fc.nat(1), fc.nat(8), fc.integer({ min: 1, max: 4 }))
      .map(([day, from, length]): Meeting => [
        day,
        480 + from * 30,
        480 + (from + length) * 30,
        ALL,
      ]);
    fc.assert(
      fc.property(fc.array(meeting, { maxLength: 10 }), (meetings) => {
        const slots = classSlots(term, { X: { LEC: "A00" } }, { X: snapshot(...meetings) });
        for (const a of slots) {
          expect(a.lane).toBeLessThan(a.lanes);
          for (const b of slots) {
            const overlap = a !== b && a.day === b.day && a.start < b.end && b.start < a.end;
            if (overlap) expect(a.lane).not.toBe(b.lane);
          }
        }
      }),
    );
  });
});
