/** A very small version of the site's data. */

import type {
  DatesFile,
  IndexFile,
  Meeting,
  ProfessorsFile,
  ProgramRule,
  SectionsFile,
  SubjectFile,
  Term,
} from "@uoplan/data/schema";

export const winter: Term = {
  id: "2271",
  season: "winter",
  year: 2027,
  firstMonday: "2027-01-11",
  weeks: 14,
  starts: "2027-01-11",
  ends: "2027-04-14",
  breaks: [{ from: "2027-02-14", to: "2027-02-20", name: "Reading week", nameFr: "Relâche" }],
  makeups: [],
  folder: "sections/2271",
};

export const at = (day: number, hour: number): Meeting => [day, hour * 60, hour * 60 + 80, 0x3fff];

const index: IndexFile = {
  school: "uottawa",
  updated: "2026-12-01",
  faculties: [],
  subjects: [
    {
      code: "CSI",
      name: "Computer Science",
      nameFr: "Informatique",
      faculty: null,
      courses: [
        ["2110", "Data Structures and Algorithms", 3, 1, 700, 900, 430],
        ["2132", "Databases I", 3, 1, 800, 400],
      ],
    },
    {
      code: "ITI",
      name: "Information Technology",
      nameFr: "Technologie de l’information",
      faculty: null,
      courses: [["1121", "Introduction to Computing II", 3, 1, 600, 800]],
    },
  ],
  terms: [winter],
  programYears: [{ year: 2026, file: "programs/2026.json" }],
  files: {
    subjects: "subjects",
    retired: "retired.json",
    professors: "professors.json",
    requires: "requires.json",
    search: "search.json",
    dates: { en: "dates.en.json" },
  },
};

const computing: SubjectFile = {
  people: { 0: ["Ada Martin", 45] },
  courses: {
    "2110": {
      description: "Trees and graphs. See also CSI 2132.",
      requires: "Prerequisite: ITI 1121.",
      grades: [["2259", [0], [30, 20, 10, 10, 5, 5, 5, 5, 5, 3, 2]]],
    },
  },
};

const lecture = (id: string, ...meetings: Meeting[]) => ({
  id,
  type: "LEC",
  meetings,
  professors: [0],
});

const sections: SectionsFile = {
  people: { 0: ["Ada Martin", 45] },
  courses: [
    { code: "CSI 2110", sections: [lecture("A00", at(0, 10)), lecture("B00", at(1, 13))] },
    { code: "CSI 2132", sections: [lecture("A00", at(3, 13))] },
  ],
};

const professors: ProfessorsFile = {
  professors: [
    ["Ada Martin", 45, 12, 700, 900, ["CSI 2110"]],
    ["Zoé Martineau", 0, 0, 0, 0, []],
  ],
};

const rules: ProgramRule[] = [
  { type: "course", code: "ITI 1121", credits: 3 },
  { type: "course", code: "CSI 2110", credits: 3 },
  { type: "course", code: "CSI 2132", credits: 3 },
];

const dates: DatesFile = {
  source: "",
  terms: [
    {
      id: "2271",
      year: 2027,
      season: "winter",
      dates: [
        {
          id: "change",
          topic: "Last day to change courses",
          text: "January 22, 2099",
          category: "deadlines",
          from: "2099-01-22",
          effect: "deadline",
        },
      ],
    },
  ],
};

/** By address on the site. */
export const files: Record<string, unknown> = {
  "latest/uottawa.json": { index: "index.test.json" },
  "data/uottawa/index.test.json": index,
  "data/uottawa/retired.json": {},
  "data/uottawa/subjects/CSI-2.json": computing,
  "data/uottawa/sections/2271/CSI.json": sections,
  "data/uottawa/professors.json": professors,
  "data/uottawa/requires.json": { "CSI 2110": { type: "course", code: "ITI 1121" } },
  "data/uottawa/programs/2026.json": [
    {
      slug: "honours-computing",
      title: "Honours Computing",
      level: "undergraduate",
      kind: "degree",
      file: "rules/honours-computing.json",
    },
  ],
  "data/uottawa/rules/honours-computing.json": rules,
  "data/uottawa/dates.en.json": dates,
};
