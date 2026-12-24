import { expect, test } from "vitest";
import { enrolCommand, enrolText } from "./enrol.ts";

const courses = [
  {
    code: "CSI 2110",
    sections: [
      { type: "LEC", id: "A00" },
      { type: "LAB", id: "L01-2" },
    ],
  },
  { code: "MAT 1320", sections: [{ type: "LEC", id: "B00", crn: "30123" }] },
];

test("text to enrol from", () => {
  expect(enrolText(courses)).toBe("CSI 2110\nLEC A00\nLAB L01\n\nMAT 1320\nLEC B00 (CRN 30123)");
});

test("the command holds the bytes the tool's own test reads", () => {
  // From packages/proto/fixtures/cli-schedule-payload.json, which `apps/cli` decodes in its tests.
  const payload =
    "CMkREiEKB0NTSTIxMTASCgoDTEVDEgNBMDASCgoDTEFCEgNMMDESFQoHTUFUMTMyMBIKCgNMRUMSA0IwMA";
  expect(enrolCommand("2249", courses)).toBe(`uoplan run ${payload}`);
});
