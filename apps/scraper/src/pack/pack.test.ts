import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Meeting, SectionsFile, SubjectFile } from "@uoplan/data/schema";
import { allCourses, creditsInPrograms, programKind, requires } from "./catalogue.ts";
import { trimRow } from "./codes.ts";
import { answerAverage, Average, gradeRow, surveyRow, surveyTopic } from "./marks.ts";
import { pack } from "./pack.ts";
import type { Save } from "./pack.ts";
import { isOnline, lectureGroups, meetings, ownNote, packSections } from "./sections.ts";
import type { Source, SourceSection, SourceTime } from "./source.ts";
import { termWeeks, weekMask } from "./weeks.ts";

const winter = termWeeks([["2027-01-11", "2027-04-14"]]);
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const iso = (day: number) => new Date(Date.UTC(2027, 0, 11 + day)).toISOString().slice(0, 10);

const section = (sectionCode: string, component: string, more: Partial<SourceSection> = {}) =>
  ({ sectionCode, component, section: sectionCode, times: [], ...more }) satisfies SourceSection;

describe("weeks", () => {
  it("counts from the Monday of the first class", () => {
    expect(termWeeks([["2026-09-09", "2026-12-09"]])).toEqual({
      firstMonday: "2026-09-07",
      weeks: 14,
      starts: "2026-09-09",
      ends: "2026-12-09",
    });
  });

  it("ignores a date far outside the term", () => {
    const ranges: [string, string][] = [
      ["2026-09-09", "2026-12-09"],
      ["2026-09-09", "2026-12-09"],
      ["2026-05-11", "2027-04-27"],
    ];
    expect(termWeeks(ranges).weeks).toBe(14);
  });

  it("skips the first week for a day before the start", () => {
    const fall = termWeeks([["2026-09-09", "2026-12-09"]]);
    expect(weekMask(fall, 0, fall.starts, fall.ends) & 1).toBe(0);
    expect(weekMask(fall, 2, fall.starts, fall.ends) & 1).toBe(1);
  });
});

describe("meetings", () => {
  it("joins the dates of a class held every two weeks", () => {
    const times = [0, 14, 28].map((d) => ({
      day: "Mo",
      startMinutes: 600,
      endMinutes: 680,
      meetingDates: [iso(d), iso(d)],
    }));
    expect(meetings(times, winter)).toEqual([[0, 600, 680, 0b10101]]);
  });

  it("holds exactly the classes of the source, whatever the ranges", () => {
    const time = fc
      .tuple(fc.nat(6), fc.nat(2), fc.nat(80), fc.nat(40))
      .map(([day, slot, from, length]): SourceTime => ({
        day: DAYS[day],
        startMinutes: 600 + slot * 90,
        endMinutes: 680 + slot * 90,
        meetingDates: [iso(from), iso(from + length)],
      }));
    fc.assert(
      fc.property(fc.array(time, { maxLength: 8 }), (times) => {
        const expected = new Set<string>();
        for (const t of times) {
          for (let d = 0; d < winter.weeks * 7; d++) {
            const inside = iso(d) >= t.meetingDates![0] && iso(d) <= t.meetingDates![1];
            if (inside && DAYS[d % 7] === t.day) expected.add(`${iso(d)} ${t.startMinutes}`);
          }
        }
        const packed = new Set<string>();
        for (const [day, start, , weeks] of meetings(times, winter)) {
          for (let w = 0; w < 32; w++) {
            if ((weeks >>> w) & 1) packed.add(`${iso(w * 7 + day)} ${start}`);
          }
        }
        expect(packed).toEqual(expected);
      }),
    );
  });
});

describe("packSections", () => {
  const packed = (s: SourceSection) => {
    const people = { professors: () => [], likely: () => [], rating: () => 1, grade: () => 1 };
    const breaks = [{ from: "2027-02-15", to: "2027-02-19", name: "", nameFr: "" }];
    const schedule = {
      termId: "1",
      schedules: [{ courseCode: "ELEC 4601", components: { [s.component]: [s] } }],
    };
    return packSections(schedule, winter, people, breaks).get("ELEC")![0].sections[0];
  };
  const thursdays: SourceTime = {
    day: "Th",
    startMinutes: 600,
    endMinutes: 700,
    meetingDates: ["2027-01-28", "2027-04-14"],
  };

  // Carleton lists PHYS 1108's dates one by one: 28 January, 11 February, 4 March, …
  it("keeps every second week of an odd or even lab, and skips the break", () => {
    const [meeting] = packed(section("A1O", "LAB", { crn: "1", times: [thursdays] })).meetings;
    const weeks = [2, 4, 7, 9, 11].reduce((mask, week) => mask | (1 << week), 0);
    expect(meeting).toEqual([3, 600, 700, weeks]);
    const note = "Class meets once every second week.";
    expect(packed(section("A", "LEC", { crn: "1", note, times: [thursdays] }))).toMatchObject({
      note,
      meetings: [meeting],
    });
    const usual = packed(section("A1", "LAB", { crn: "1", times: [thursdays] }));
    expect(usual.meetings).not.toEqual([meeting]);
  });

  it("keeps the dates of a section without times", () => {
    expect(packed(section("J00", "LEC", { dates: ["2027-01-05", "2027-01-22"] })).dates).toEqual([
      "2027-01-05",
      "2027-01-22",
    ]);
    expect(packed(section("A00", "LEC", { dates: [winter.starts, winter.ends] })).dates).toBe(
      undefined,
    );
  });

  it("leaves out of a note what the section says already", () => {
    expect(ownNote("Section Type - IN-PERSON.")).toBe(undefined);
    expect(ownNote("Section Type - In-person (Campus presence). Open only to B.Eng.")).toBe(
      "Open only to B.Eng.",
    );
  });
});

describe("lectureGroups", () => {
  const groups = (list: SourceSection[]) =>
    Object.fromEntries([...lectureGroups(list)].map(([s, g]) => [s.sectionCode, g]));

  it("matches labs by letter", () => {
    const list = ["A00", "B00"].map((s) => section(s, "LEC"));
    const labs = ["A01", "B01", "Z01"].map((s) => section(s, "LAB"));
    expect(groups([...list, ...labs])).toEqual({
      A00: [1],
      B00: [2],
      A01: [1],
      B01: [2],
      Z01: [1, 2],
    });
  });

  it("knows the lectures of placements, and lets an odd one be chosen", () => {
    const list = ["K00", "P100", "P200", "C01"].map((s) => section(s, "STG"));
    const groupsOf = ["K01", "P01"].map((s) => section(s, "DGD"));
    expect(groups([...list, ...groupsOf])).toEqual({
      K00: [1],
      P100: [2],
      P200: [3],
      C01: [4],
      K01: [1],
      P01: [2, 3],
    });
  });

  const listed = (code: string, type: string, ...links: string[][]) =>
    section(code, type, { crn: code, ...(links.length > 0 ? { links } : {}) });

  it("prefers the school's own links", () => {
    const list = [
      listed("A", "LEC", ["T01", "T02"]),
      listed("B", "LEC", ["T02"]),
      listed("T01", "TUT", ["A"]),
      listed("T02", "TUT", ["A", "B"]),
    ];
    expect(groups(list)).toEqual({ A: [1], B: [2], T01: [1], T02: [1, 2] });
  });

  it("lets a listed section without links stand alone", () => {
    const topics = [listed("A", "LAB"), listed("C", "LEC")];
    expect(groups(topics)).toEqual({ A: [1], C: [2] });
    const mixed = [listed("A", "LEC", ["A1"]), listed("C", "LEC"), listed("A1", "TUT", ["A"])];
    expect(groups(mixed)).toEqual({ A: [1], C: [2], A1: [1] });
  });

  it("leaves a single lecture alone", () => {
    expect(groups([section("A00", "LEC"), section("A01", "LAB")])).toEqual({});
  });
});

describe("marks", () => {
  it("averages letters only", () => {
    const row = gradeRow("2261", [4], { "A+": 1, B: 1, F: 0, DR: 2, S: 3 })!;
    expect(row).toEqual(["2261", [4], [1, 0, 0, 0, 1], 2, 3]);
    expect(new Average().add(row[2]).value).toBe(800);
    expect(gradeRow("2261", [], { A: 0 })).toBeNull();
  });

  it("counts an incomplete and an absence as an F", () => {
    const [, , counts] = gradeRow("2261", [], { "A+": 1, F: 1, EIN: 1, ABS: 1 })!;
    expect(counts).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]);
  });

  it("reads both survey wordings", () => {
    expect(surveyTopic("The course is well organized")).toBe("organized");
    expect(surveyTopic("The professor’s feedback contributes to my learning.")).toBe("feedback");
    expect(surveyTopic("What is the percentage of classes you attended?")).toBeUndefined();
    const options = [
      { label: "agree", count: 1 },
      { label: "disagree", count: 1 },
      { label: "question not applicable", count: 9 },
    ];
    expect(answerAverage(options)).toBe(3);
    expect(surveyRow("2261", 1, { section: "A", professor: "", questions: [] })).toBeNull();
  });
});

it("trims empty values from the end of a row only", () => {
  expect(trimRow(["1", 0, 5, 0, undefined])).toEqual(["1", 0, 5]);
});

it("calls a course online when every type of class can be taken there", () => {
  const at = (online: boolean): Meeting => (online ? [0, 600, 680, 1, 1] : [0, 600, 680, 1]);
  const lecture = { id: "A00", type: "LEC", meetings: [at(true)] };
  const lab = { id: "A01", type: "LAB", meetings: [at(false)] };
  expect(isOnline([lecture])).toBe(true);
  expect(isOnline([lecture, lab])).toBe(false);
  expect(isOnline([lecture, lab, { ...lab, id: "A02", meetings: [], online: true }])).toBe(true);
  expect(isOnline([{ ...lecture, meetings: [at(true), at(false)] }])).toBe(false);
  expect(isOnline([{ ...lecture, status: "closed" }])).toBe(false);
  expect(isOnline([])).toBe(false);
});

it("drops prerequisite groups that hold one thing", () => {
  const course = { type: "course" as const, code: "mat1320" };
  expect(requires({ type: "and_group", children: [course] })).toEqual({
    type: "course",
    code: "MAT 1320",
  });
  expect(requires({ type: "or_group", children: [] })).toBeNull();
});

it.each([
  ["LIN 3350 with a minimum grade of B", "minimum grade of B"],
  ["LIN 3750 avec une note de passage de B", "note de passage de B"],
  ["ADM 2350 (B+ or higher)", "B+ or higher"],
])("keeps the grade in %s", (text, grade) => {
  expect(requires({ type: "course", code: text.slice(0, 8), text })).toEqual({
    type: "all",
    of: [
      { type: "course", code: text.slice(0, 8) },
      { type: "other", text: grade, kind: "standing" },
    ],
  });
});

it("keeps which prerequisites may be taken in the same term", () => {
  const course = { type: "course" as const, code: "MATH 1800" };
  const sameTerm = { ...course, sameTerm: true };
  expect(requires({ type: "and_group", children: [course, sameTerm] })).toEqual({
    type: "all",
    of: [
      { type: "course", code: "MATH 1800" },
      { type: "course", code: "MATH 1800", sameTerm: true },
    ],
  });
});

it("takes the credits of courses without a description from the programs", () => {
  const row = { type: "course", code: "ACSE 4918", credits: 1 };
  const requirements = [{ type: "group", title: "6. 1.0 credit from", options: [row] }];
  const programs = [{ title: "Bachelor of Engineering", slug: "engineering", requirements }];
  const credits = creditsInPrograms([{ year: 2026, courses: [], programs }]);
  expect(credits.get("ACSE 4918")).toBe(1);
});

it.each([
  ["Minor in History", "minor"],
  ["Mineure en lettres françaises", "minor"],
  ["Advanced Minor in Theatre", "minor"],
  ["Certificat Rédaction professionnelle et édition", "other"],
  ["Option in Management", "other"],
  ["Honours BSc Computer Science, Data Science Option", "degree"],
  ["Biology with Concentration in Physiology B.Sc. Honours", "degree"],
  ["Bachelor of Science with Double Minor", "degree"],
  ["Mention : français : Law (4.0 credits)", "other"],
  ["Washington Center Internship Program (2.5 credits)", "other"],
])("%s is a %s", (title, kind) => {
  expect(programKind(title)).toBe(kind);
});

describe("pack", () => {
  const question = {
    question: "The professor is well prepared",
    registeredStudents: 20,
    responses: 2,
    // Counts the "no feedback" that nobody should count.
    average: 1,
    options: [
      { label: "agree", count: 2 },
      { label: "disagree", count: 0 },
    ],
  };
  const source: Source = {
    catalogues: [
      { year: 2025, courses: [{ code: "CSI 1000", title: "Old" }], programs: [] },
      {
        year: 2026,
        courses: [{ code: "CSI 2110", title: "Data Structures", credits: 3, description: "Trees" }],
        programs: [{ title: "Minor in X", slug: "undergrad/minor-x", requirements: [] }],
      },
    ],
    disciplines: { faculties: [], disciplines: [{ code: "CSI", name: "Computer Science" }] },
    terms: [{ termId: "2271", name: "2027 Winter Term" }],
    schedules: [
      {
        termId: "2271",
        schedules: [
          {
            courseCode: "CSI2110",
            components: {
              LEC: [
                section("A00", "LEC", {
                  status: "Closed",
                  times: [
                    {
                      day: "Mo",
                      startMinutes: 600,
                      endMinutes: 680,
                      instructor: "Ada Lovelace",
                      meetingDates: ["2027-01-11", "2027-04-14"],
                    },
                  ],
                }),
              ],
            },
          },
          {
            courseCode: "NEW 1100",
            title: "Brand New",
            components: { LEC: [section("A00", "LEC")] },
          },
        ],
      },
    ],
    grades: [
      {
        code: "CSI 2110",
        // Taught by two, so listed twice.
        sections: ["Ada Lovelace", "Alan Turing"].map((name) => ({
          termId: 2261,
          section: "A",
          name,
          distribution: { A: 10 },
        })),
      },
    ],
    professors: [
      { slug: "ada-2", name: "Ada Lovelace", legacyIds: [], rating: 4.5, aliases: [] },
      { slug: "alan-turing", name: "Alan Turing", legacyIds: [], aliases: [] },
    ],
    surveys: [
      {
        term: "2261",
        courses: [
          {
            code: "CSI 2110",
            // One report about both sections.
            sections: ["B", "C"].map((name) => ({
              section: name,
              professor: "Ada Lovelace",
              questions: [question],
            })),
          },
        ],
      },
    ],
    dates: {},
  };
  const files = new Map<string, unknown>();
  const save: Save = {
    file: (name, content) => (files.set(name, content), name),
    folder: (name, all) => {
      for (const [key, content] of all) files.set(`${name}/${key}`, content);
      return name;
    },
  };
  const index = pack("uottawa", source, "2026-12-24", save);

  it("lists current courses, and keeps old ones apart", () => {
    expect(index.subjects.map((s) => [s.code, s.courses])).toEqual([
      ["CSI", [["2110", "Data Structures", 3, 1, 900, 10, 500]]],
      ["NEW", [["1100", "Brand New", 0, 1]]],
    ]);
    expect(files.get("retired")).toEqual({ CSI: [["1000", "Old"]] });
  });

  it("names the people in each file", () => {
    const sections = files.get("sections/2271/CSI") as SectionsFile;
    expect(sections.people).toEqual({ 0: ["Ada Lovelace", 45, "ada-2"] });
    expect(sections.courses[0].sections[0]).toMatchObject({
      status: "full",
      professors: [0],
      rating: 45,
      grade: 900,
    });
    const subject = files.get("subjects/CSI-2") as SubjectFile;
    expect(subject.courses["2110"].grades).toEqual([["2261", [0, 1], [0, 10]]]);
    expect(subject.courses["2110"].surveys).toEqual([["2261", 0, 2, 20, [0, 0, 500]]]);
    expect(subject.people).toEqual({ ...sections.people, 1: ["Alan Turing"] });
  });
});

it("cuts the line stuck to the class types in files of old years", () => {
  const course = (component: string) => ({
    code: "ADM 1100",
    title: "",
    description: "",
    component,
  });
  const read = (component: string) =>
    allCourses([{ year: 2017, courses: [course(component)], programs: [] }]).get("ADM 1100")
      ?.component;
  expect(read("Discussion Group, LecturePrerequisite: ADM 1100")).toBe("Discussion Group, Lecture");
  expect(read("Cours magistralPréalable : MAT 1700")).toBe("Cours magistral");
  expect(read("Laboratory, Lecture")).toBe("Laboratory, Lecture");
});
