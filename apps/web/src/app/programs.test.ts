import type { ProgramSummary } from "@uoplan/data/schema";
import { describe, expect, it } from "vitest";
import { findPrograms, matchPrograms, programTitle, shortTitle } from "./programs.ts";

const program = (
  title: string,
  kind: ProgramSummary["kind"] = "degree",
  level: ProgramSummary["level"] = "undergraduate",
): ProgramSummary => ({ slug: title, title, kind, level, file: `${title}.json` });

const programs = [
  program("BASc Computer Engineering"),
  program("Master of Science Biology", "degree", "graduate"),
  program("Honours BSc Computer Science"),
  program("Honours BSc Computer Science, Data Science Option", "other"),
  program("Major in Computer Science"),
  program("Minor in Computer Science", "minor"),
  program("Minor in Mathematics", "minor"),
  program("Honours Bachelor of Science in Food Sciences"),
  program("Honours BA Psychology"),
  program("Major in Psychology"),
  program("B.A. spécialisé Lettres françaises"),
];
const find = (query: string, minors = false) =>
  findPrograms(programs, query, { minors }).map((p) => p.title);

describe("titles", () => {
  it.each([
    ["Honours BSc Computer Science", "Computer Science"],
    ["Honours Bachelor of Science in Food Sciences", "Food Sciences"],
    ["Joint Honours BSc in Computer Science and Mathematics", "Computer Science and Mathematics"],
    ["Major in Biblical Studies", "Biblical Studies"],
    ["BASc Mechanical Engineering", "Mechanical Engineering"],
    ["Computer Science B.C.S. Honours (20.0 credits)", "Computer Science"],
    ["Mechanical Engineering Bachelor of Engineering (21.0 credits)", "Mechanical Engineering"],
    ["Bachelor of Social Work (20.0 credits)", "Social Work"],
    ["Biology (Joint) B.Sc.", "Biology (Joint)"],
    ["Licentiate in Law (LLL)", "Licentiate in Law (LLL)"],
  ])("shortens %s", (title, short) => expect(shortTitle(title)).toBe(short));

  it("leaves the stated credits out", () =>
    expect(programTitle("Minor in Law (4.0 credits)")).toBe("Minor in Law"));
});

describe("findPrograms", () => {
  it("puts degrees before options and minors", () =>
    expect(find("comp sci")).toEqual([
      "Major in Computer Science",
      "Honours BSc Computer Science",
      "Honours BSc Computer Science, Data Science Option",
      "Minor in Computer Science",
      "BASc Computer Engineering",
    ]));
  it("puts minors first when adding one", () =>
    expect(find("computer", true)[0]).toBe("Minor in Computer Science"));
  it("knows the short and the long name of a degree", () => {
    expect(find("bachelor of science comp")).toContain("Honours BSc Computer Science");
    expect(find("B.Sc. food")).toEqual(["Honours Bachelor of Science in Food Sciences"]);
  });
});

it.each(["informatique", "informat", "Informatique, mineure"])("finds %s", (query) =>
  expect(find(query)).toContain("Minor in Computer Science"),
);

describe("matchPrograms", () => {
  it("finds the degree and the minor of a transcript", () =>
    expect(
      matchPrograms(
        programs,
        "Honours Bachelor of Science in Computer Science with Minor in Mathematics",
      ),
    ).toEqual(["Honours BSc Computer Science", "Minor in Mathematics"]));
  it("does not take a minor for the degree", () =>
    expect(
      matchPrograms(programs, "Bachelor of Social Sciences in Alchemy with Minor in Mathematics"),
    ).toEqual([]));
  it.each([
    ["Baccalauréat ès sciences spécialisé en informatique", ["Honours BSc Computer Science"]],
    [
      "Baccalauréat ès sciences spécialisé en informatique avec mineure en mathématiques",
      ["Honours BSc Computer Science", "Minor in Mathematics"],
    ],
    ["Baccalauréat ès sciences appliquées en génie informatique", ["BASc Computer Engineering"]],
    [
      "Baccalauréat ès arts avec majeure en psychologie et mineure en informatique",
      ["Major in Psychology", "Minor in Computer Science"],
    ],
    [
      "Baccalauréat ès arts spécialisé en lettres françaises",
      ["B.A. spécialisé Lettres françaises"],
    ],
    [
      "Honours Bachelor of Arts with Major in Psychology and Minor in Mathematics",
      ["Major in Psychology", "Minor in Mathematics"],
    ],
    [
      "Honours Bachelor of Arts in Psychology and Minor in Mathematics",
      ["Honours BA Psychology", "Minor in Mathematics"],
    ],
  ])("understands %s", (named, expected) =>
    expect(matchPrograms(programs, named)).toEqual(expected),
  );
  it("does not guess", () =>
    expect(matchPrograms(programs, "Baccalauréat ès sciences")).toEqual([]));
});
