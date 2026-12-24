import { describe, expect, it } from "vitest";

import { parseElectiveRequirement, processRequirements } from "./requirements.ts";
import type { ProgramRequirement } from "./schema.ts";

describe("program requirements as a person reads them", () => {
  it("keeps non-indented option children inside their option branch", () => {
    const flat: ProgramRequirement[] = [
      { type: "section", title: "Coursework or Project" },
      { type: "group", title: "One option from the following:", credits: 9, options: [] },
      { type: "section", title: "Option 1:" },
      { type: "course", code: "BMG 6000", credits: 6 },
      { type: "elective", title: "3 elective course units at the graduate level", credits: 3 },
      { type: "section", title: "Seminar" },
      { type: "course", code: "BMG 6996" },
    ];

    expect(processRequirements(flat)).toEqual([
      {
        type: "and",
        title: "Coursework or Project",
        options: [
          {
            type: "options_group",
            title: "One option from the following:",
            credits: 9,
            options: [
              {
                type: "and",
                title: "Option 1:",
                options: [
                  { type: "course", code: "BMG 6000", credits: 6 },
                  {
                    type: "elective",
                    title: "3 elective course units at the graduate level",
                    credits: 3,
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: "and",
        title: "Seminar",
        options: [{ type: "course", code: "BMG 6996" }],
      },
    ]);
  });

  it("ends an indented-style option at the first following non-indented requirement", () => {
    // Mirrors Honours BSc Computer Science: the Option headers and their
    // children are indented (margin-left), and the requirement immediately
    // after them ("12 optional course units…") is NOT indented, so it belongs
    // to the program, not to Option 2.
    const flat: ProgramRequirement[] = [
      {
        type: "elective",
        title: "One option from the following:",
        credits: 6,
      },
      { type: "section", title: "Option 1:", indented: true },
      {
        type: "discipline_elective",
        title: "6 optional course units in computer engineering (CEG)",
        indented: true,
      },
      { type: "section", title: "Option 2:", indented: true },
      { type: "course", code: "CSI 2372", indented: true },
      {
        type: "discipline_elective",
        title: "and 3 optional course units in computer engineering (CEG)",
        indented: true,
      },
      {
        type: "discipline_elective",
        title: "12 optional course units in computer science (CSI) at the 4000 level",
        credits: 12,
      },
      {
        type: "discipline_elective",
        title: "3 optional course units in computer science (CSI) or software engineering (SEG)",
        credits: 3,
      },
    ];

    expect(processRequirements(flat)).toEqual([
      {
        type: "options_group",
        title: "One option from the following:",
        credits: 6,
        options: [
          {
            type: "and",
            title: "Option 1:",
            options: [
              {
                type: "discipline_elective",
                title: "6 optional course units in computer engineering (CEG)",
                indented: true,
              },
            ],
          },
          {
            type: "and",
            title: "Option 2:",
            options: [
              { type: "course", code: "CSI 2372", indented: true },
              {
                type: "discipline_elective",
                title: "and 3 optional course units in computer engineering (CEG)",
                indented: true,
              },
            ],
          },
        ],
      },
      {
        type: "discipline_elective",
        title: "12 optional course units in computer science (CSI) at the 4000 level",
        credits: 12,
      },
      {
        type: "discipline_elective",
        title: "3 optional course units in computer science (CSI) or software engineering (SEG)",
        credits: 3,
      },
    ]);
  });

  it("starts new option branches from non-section option headers and the Opiton typo", () => {
    const flat: ProgramRequirement[] = [
      { type: "group", title: "One option from the following:", options: [] },
      { type: "elective", title: "Option 1:" },
      {
        type: "discipline_elective",
        title: "9 optional course units in economics (ECO)",
        credits: 9,
      },
      { type: "elective", title: "Opiton 2:" },
      { type: "course", code: "ECO 3150", credits: 3 },
    ];

    expect(processRequirements(flat)).toEqual([
      {
        type: "options_group",
        title: "One option from the following:",
        options: [
          {
            type: "and",
            title: "Option 1:",
            options: [
              {
                type: "discipline_elective",
                title: "9 optional course units in economics (ECO)",
                credits: 9,
              },
            ],
          },
          {
            type: "and",
            title: "Opiton 2:",
            options: [{ type: "course", code: "ECO 3150", credits: 3 }],
          },
        ],
      },
    ]);
  });

  it("nests term sections under year parent sections", () => {
    const flat: ProgramRequirement[] = [
      { type: "section", title: "YEAR 1" },
      { type: "section", title: "Fall Term" },
      { type: "course", code: "PSY 4130", credits: 3 },
      { type: "section", title: "Winter Term" },
      { type: "course", code: "PSY 5102", credits: 3 },
      { type: "section", title: "YEAR 2" },
      { type: "course", code: "PSY 7103", credits: 3 },
    ];

    expect(processRequirements(flat)).toEqual([
      {
        type: "and",
        title: "YEAR 1",
        options: [
          {
            type: "and",
            title: "Fall Term",
            options: [{ type: "course", code: "PSY 4130", credits: 3 }],
          },
          {
            type: "and",
            title: "Winter Term",
            options: [{ type: "course", code: "PSY 5102", credits: 3 }],
          },
        ],
      },
      {
        type: "and",
        title: "YEAR 2",
        options: [{ type: "course", code: "PSY 7103", credits: 3 }],
      },
    ]);
  });

  it("keeps the rows of an option when only its header is indented", () => {
    const rules = processRequirements([
      { type: "group", title: "One option from the following:", credits: 6, options: [] },
      { type: "section", title: "Option 1:", indented: true },
      { type: "course", code: "CRM 4100", credits: 3 },
      { type: "course", code: "CRM 4200", credits: 3 },
      { type: "section", title: "Option 2:", indented: true },
      { type: "course", code: "FEM 4100", credits: 6 },
    ]);
    expect(rules).toHaveLength(1);
    expect(rules[0].options).toMatchObject([
      { title: "Option 1:", options: [{ code: "CRM 4100" }, { code: "CRM 4200" }] },
      { title: "Option 2:", options: [{ code: "FEM 4100" }] },
    ]);
  });

  it("puts indented headings next to each other and not in one another", () => {
    const rules = processRequirements([
      { type: "section", title: "Area of Expertise" },
      { type: "section", title: "Clinical Trials", indented: true },
      { type: "course", code: "EPI 5100" },
      { type: "section", title: "Health Data", indented: true },
      { type: "course", code: "EPI 5200" },
    ]);
    expect(rules).toMatchObject([
      {
        title: "Area of Expertise",
        options: [{ title: "Clinical Trials" }, { title: "Health Data" }],
      },
    ]);
  });

  it("reads '3000-4000 level' as both levels", () => {
    const text = "6 course units from the 3000-4000 level in Indigenous Studies (EAS)";
    expect(parseElectiveRequirement(text)).toMatchObject({
      type: "discipline_elective",
      disciplineLevels: [{ discipline: "EAS", levels: [3000, 4000] }],
    });
  });
});
