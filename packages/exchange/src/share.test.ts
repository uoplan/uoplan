import fc from "fast-check";
import { expect, test } from "vitest";
import { decodeShare, encodeShare } from "./share.ts";
import type { SharedTimetable } from "./share.ts";

const five: SharedTimetable = {
  school: "uottawa",
  term: "2271",
  timetable: {
    "CSI 2110": { LEC: "A00", LAB: "A01", DGD: "A02" },
    "MAT 1341": { LEC: "B00", DGD: "B03" },
    "PHY 1122": { LEC: "C00", LAB: "C04", TUT: "C05" },
    "ENG 1112": { LEC: "Z00" },
    "ITI 1121": { LEC: "A00", LAB: "A02", TUT: "A06" },
  },
};

test("the format of version 1 never changes", () => {
  const { timetable } = five;
  const shared: SharedTimetable = {
    school: "uottawa",
    term: "2271",
    timetable: { "CSI 2110": timetable["CSI 2110"], "ITI 1121": { NEW: "A00-2" } },
    title: "Été",
  };
  const code = "1u2271.CSI2110aA00bA01cA02.ITI1121zNEWzA00-2_w4l0w6k";
  expect(encodeShare(shared)).toBe(code);
  expect(decodeShare(code)).toEqual(shared);
});

test("five courses fit in 120 characters", () => {
  expect(encodeShare(five).length).toBeLessThan(120);
});

test("any timetable comes back as it was, even through a URL", () => {
  const code = fc.stringMatching(/^[A-Z]{3,4} \d{4,5}[A-Z]?$/);
  const type = fc.oneof(fc.constantFrom("LEC", "LAB", "FC"), fc.stringMatching(/^[A-Z]{1,3}$/));
  const section = fc.stringMatching(/^[A-Z][A-Z0-9]{0,3}(-\d)?$/);
  const shared = fc.record(
    {
      school: fc.constantFrom("uottawa" as const, "carleton" as const),
      term: fc.stringMatching(/^\d{4,6}$/),
      timetable: fc.dictionary(code, fc.dictionary(type, section, { noNullPrototype: true }), {
        noNullPrototype: true,
      }),
      title: fc.string({ unit: "grapheme", minLength: 1 }),
    },
    { requiredKeys: ["school", "term", "timetable"] },
  );
  fc.assert(
    fc.property(shared, (shared) => {
      const text = encodeShare(shared);
      expect(encodeURIComponent(text)).toBe(text);
      expect(decodeShare(text)).toEqual(shared);
    }),
  );
});

test("other text gives null, and never an error", () => {
  const texts = [
    "",
    "1",
    "2u2271",
    "1x2271",
    "1u2271.",
    "1u2271.CSI",
    "1u2271.CSI2110aa",
    "1u2271_%",
  ];
  for (const text of [...texts, "1u2271_A", "1u2271_gICA"]) expect(decodeShare(text)).toBeNull();

  const almost = fc
    .array(fc.constantFrom(...Array.from("1uczab.-_A0"), "CSI2110", "2271"))
    .map((a) => a.join(""));
  fc.assert(fc.property(fc.oneof(fc.string(), almost), (text) => void decodeShare(text)));
  fc.assert(
    fc.property(almost, (rest) => {
      const shared = decodeShare(`1u2271${rest}`);
      if (shared) expect(decodeShare(encodeShare(shared))).toEqual(shared);
    }),
  );
});
