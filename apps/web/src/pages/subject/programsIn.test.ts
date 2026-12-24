import type { ProgramSummary, Subject } from "@uoplan/data/schema";
import { expect, test } from "vitest";
import { programsIn } from "./programsIn.ts";

const subject = (name: string): Subject => ({
  code: name,
  name,
  nameFr: name,
  faculty: 0,
  courses: [],
});
const program = (title: string, level: ProgramSummary["level"] = "undergraduate") => ({
  slug: title,
  title,
  level,
  kind: "degree" as const,
  file: "",
});

test("programs go with the longest subject name in their title", () => {
  const politics = subject("Political Science");
  const science = subject("Science");
  const programs = [
    program("Honours BSocSc Political Science"),
    program("Minor in Science"),
    program("Conscience studies"),
    program("Master of Arts Political Science", "graduate"),
  ];
  const titles = (of: Subject) =>
    programsIn(programs, [science, politics], [of]).map((p) => p.title);
  expect(titles(politics)).toEqual(["Honours BSocSc Political Science"]);
  expect(titles(science)).toEqual(["Minor in Science"]);
});
