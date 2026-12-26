import type { ProgramSummary } from "@uoplan/data/schema";
import { expect, it } from "vitest";
import { fieldsOf } from "./fields.ts";

const fields = (...titles: string[]) =>
  fieldsOf(
    titles.map((title, i): ProgramSummary => ({
      slug: `${i}`,
      title,
      level: "undergraduate",
      kind: "degree",
      file: "",
    })),
    "en",
  ).map(({ name, ways, options }) => [name, ways.map((w) => w.label), options.map((w) => w.label)]);

it("puts all ways to study a field together", () =>
  expect(
    fields(
      "Honours BSc Physics - Photonics Option",
      "Honours BSc Physics",
      "Major in Physics",
      "Minor in Physics (30 credits)",
      "Honours BSc Physics and BASc Electrical Engineering",
      "BASc Civil Engineering, Structural and Geotechnical Option",
    ),
  ).toEqual([
    ["Civil Engineering", ["BASc, Structural and Geotechnical Option"], []],
    [
      "Physics",
      ["Honours BSc", "Major", "Minor"],
      ["Photonics Option", "+ BASc Electrical Engineering"],
    ],
  ]));

it("reads titles that end with the degree", () =>
  expect(
    fields(
      "Biology B.A. Combined Honours",
      "Biology with Concentration in Physiology B.Sc. Honours",
      "Computer Science B.C.S. Honours",
      "Computer Science Cybersecurity Stream B.C.S. Honours",
    ),
  ).toEqual([
    ["Biology", ["B.A. Combined Honours"], ["B.Sc. Honours, Physiology"]],
    ["Computer Science", ["B.C.S. Honours"], ["Cybersecurity Stream"]],
  ]));

it("says which degree an option is of when there are several", () =>
  expect(fields("Honours BA Teaching - English", "Major in Teaching - English")).toEqual([
    ["Teaching", ["Honours BA, English", "Major, English"], []],
  ]));

it("keeps credits only where titles are the same without them", () =>
  expect(
    fields(
      "Bachelor of Arts in Studies (90 credits)",
      "Bachelor of Arts in Studies (120 credits)",
      "Bachelor of Arts in Studies (120 credits)",
      "Honours BA Music (120 credits)",
    ),
  ).toEqual([
    ["Music", ["Honours BA"], []],
    ["Studies", ["Bachelor of Arts (90 credits)", "Bachelor of Arts (120 credits)"], []],
  ]));

it("keeps a title of no known form as it is", () =>
  expect(fields("Licentiate in Law", "Bachelor of Music and Honours Bachelor of Science")).toEqual([
    ["Bachelor of Music and Honours Bachelor of Science", [], []],
    ["Licentiate in Law", [], []],
  ]));

it("leaves out what is in brackets when it looks for the degree", () =>
  expect(
    fields("Mathematics (Combined B.Math./M.Sc.) B.Math.", "Physics (Theory Stream) B.Sc. Honours"),
  ).toEqual([
    ["Mathematics (Combined B.Math./M.Sc.)", ["B.Math."], []],
    ["Physics", ["B.Sc. Honours, Theory Stream"], []],
  ]));

it("puts the options of a degree that is a field itself under it", () =>
  expect(
    fields(
      "Honours Bachelor of Health Sciences",
      "Honours Bachelor of Health Sciences - Option Integrative Health Biosciences",
      "Honours Bachelor of Health Sciences - Population and Public Health Option",
      "Licentiate in Law - Evening",
    ),
  ).toEqual([
    [
      "Honours Bachelor of Health Sciences",
      ["Honours Bachelor of Health Sciences"],
      ["Integrative Health Biosciences Option", "Population and Public Health Option"],
    ],
    ["Licentiate in Law - Evening", [], []],
  ]));
