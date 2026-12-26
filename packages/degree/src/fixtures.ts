/** A small made-up school for the tests. */

import type { CourseCode, ProgramRule } from "@uoplan/data/schema";
import type { Catalogue } from "./catalogue.ts";
import { evaluateDegree } from "./evaluate.ts";
import type { DegreeInput, TakenCourse } from "./evaluate.ts";

const CREDITS: Record<CourseCode, number> = { "CSI 4900": 6, "SEM 1000": 0 };
const SUBJECTS = ["CSI", "MAT", "HIS", "SEM", "FLS"];

export const catalogue: Catalogue = {
  course: (code) => {
    if (code === "OLD 1000") return { code: "CSI 1100", credits: 3 };
    return SUBJECTS.includes(code.slice(0, 3)) ? { code, credits: CREDITS[code] ?? 3 } : undefined;
  },
  isExtra: (code) => code === "CSI 2901",
  facultyOf: (subject) => (subject === "HIS" ? 0 : 1),
  faculties: [
    { name: "Faculty of Arts", nameFr: "Faculté des arts" },
    { name: "Faculty of Science", nameFr: "Faculté des sciences" },
  ],
  isSubject: (code) => SUBJECTS.includes(code),
  named: (name) => (name.toLowerCase() === "history" ? ["HIS"] : []),
  usualCredits: 3,
  languageTwins: true,
};

export const take = (codes: string, status: TakenCourse["status"] = "done"): TakenCourse[] =>
  codes
    .split(",")
    .filter(Boolean)
    .map((raw) => {
      const code = raw.trim();
      return { code, credits: catalogue.course(code)?.credits ?? 3, status };
    });

export const evaluate = (rules: ProgramRule[], taken: TakenCourse[], more?: Partial<DegreeInput>) =>
  evaluateDegree({ programs: [{ id: "p", title: "P", rules }], taken, catalogue, ...more });

export const course = (code: CourseCode, credits?: number): ProgramRule => ({
  type: "course",
  code,
  ...(credits !== undefined && { credits }),
});

export const from = (credits: number, codes: string): ProgramRule => ({
  type: "group",
  title: `${credits} units from:`,
  credits,
  options: codes.split(",").map((code) => ({ ...course(code.trim()), indented: true })),
});

export const elective = (credits: number): ProgramRule => ({
  type: "free_elective",
  title: `${credits} free elective units`,
  credits,
});

export const inSubject = (credits: number, subject: string, levels?: number[]): ProgramRule => ({
  type: "discipline_elective",
  title: `${credits} units in ${subject}`,
  credits,
  subjects: [{ subject, ...(levels && { levels }) }],
});
