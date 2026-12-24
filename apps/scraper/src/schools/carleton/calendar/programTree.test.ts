import { describe, expect, it } from "vitest";

import type { ProgramRequirement } from "../../../catalogue/schema.ts";
import { parseProgramPage } from "./parsePrograms.ts";

const subjects = new Set(["AERO", "BIOL", "COMP", "ENGL", "HIST", "MAAE", "MATH", "PHYS", "PSCI"]);

/** "> 0.5 credit in:" is under the row above it; "# A. …" is a heading. */
function row(text: string): string {
  const [, sign, rest] = /^([>#]?) ?(.*)$/.exec(text)!;
  const [words, hours = ""] = rest.split(" | ");
  const indent = sign === ">" ? ' style="margin-left: 20px;"' : "";
  const end = `<td class="hourscol">${hours}</td></tr>`;
  if (/^(?:or )?[A-Z]{4} \d{4}/.test(words)) {
    const isOr = words.startsWith("or ") ? "orclass" : "";
    return `<tr class="${isOr}"><td class="codecol ${isOr}"><div style="margin-left: 20px;">${words}</div></td><td>T</td>${end}`;
  }
  return `<tr class="${sign === "#" ? "areaheader" : ""}"><td colspan="2"><div${indent}><span class="courselistcomment">${words}</span></div></td>${end}`;
}

const table = (rows: string, total = "") =>
  `<table class="sc_courselist">${rows.trim().split(/\n\s*/).map(row).join("")}${
    total && `<tr class="listsum"><td colspan="2">Total</td><td class="hourscol">${total}</td></tr>`
  }</table>`;

/** One line for each rule, under the rule that it belongs to. */
const outline = (rules: ProgramRequirement[], depth = 0): string[] =>
  rules.flatMap((rule) => [
    "  ".repeat(depth) +
      [rule.code ? "" : rule.type, rule.credits, rule.code ?? rule.title].filter(Boolean).join(" "),
    ...outline(rule.options ?? [], depth + 1),
  ]);

const pages = (html: string) =>
  parseProgramPage(html, "https://example.com/x/", subjects).programs.map((program) =>
    outline(program.requirements),
  );
const read = (rows: string) => pages(`<h3 id="p">P (20.0 credits)</h3>${table(rows)}`)[0];

describe("the rows of a program", () => {
  it("does not take a total for what is left to choose", () => {
    expect(read("8. Sufficient free electives to make 20.0 credits for the degree.")).toEqual([
      "free_elective 8. Sufficient free electives to make 20.0 credits for the degree.",
    ]);
  });

  it("keeps the parts of an item apart", () => {
    expect(
      read(`
        1. 1.5 credits in history: | 1.5
        > a. 1.0 credit from: Foundations
        HIST 1001 [0.5]
        HIST 1002 [0.5]
        HIST 1003 [0.5]
        > b. 0.5 credit in HIST at the 3000-level`),
    ).toEqual([
      "group 1.5 1. 1.5 credits in history:",
      "  group 1 a. 1.0 credit from: Foundations",
      "    0.5 HIST 1001",
      "    0.5 HIST 1002",
      "    0.5 HIST 1003",
      "  discipline_elective 0.5 b. 0.5 credit in HIST at the 3000-level",
    ]);
  });

  it("knows a section that is not styled as a heading", () => {
    expect(
      read(`
        # A. Credits Included in the Major CGPA (1.0 credits)
        1. 1.0 credit in COMP | 1.0
        B. Credits Not Included in the Major CGPA (2.0 credits) | 2.0
        2. 2.0 credits in free electives | 2.0`),
    ).toEqual([
      "and A. Credits Included in the Major CGPA (1.0 credits)",
      "  discipline_elective 1 1. 1.0 credit in COMP",
      "and B. Credits Not Included in the Major CGPA (2.0 credits)",
      "  free_elective 2 2. 2.0 credits in free electives",
    ]);
  });

  it("ends a choice with its item, also after 'OR (with permission)'", () => {
    const rules = read(`
      8. 0.5 credit in: | 0.5
      SYSC 4201 [0.5]
      9. 1.0 credit from: | 1.0
      BIOL 4201 [0.5]
      BIOL 4309 [0.5]
      # OR (with permission of the department)
      > 1.0 credit in BIOL at the 4000-level`);
    expect(rules.filter((line) => !line.startsWith(" "))).toEqual([
      "group 0.5 8. 0.5 credit in:",
      "group 1 9. 1.0 credit from:",
    ]);
    expect(rules.at(-1)).toContain("1.0 credit in BIOL at the 4000-level");
  });

  it("reads 'and one from:' as a list of its own", () => {
    expect(
      read(`
        1. 1.0 credit from: | 1.0
        ENGL 1000 [1.0]
        > or
        ENGL 1010 [0.5]
        > and one of:
        ENGL 1009 [0.5]
        ENGL 1100 [0.5]`),
    ).toEqual([
      "group 1 1. 1.0 credit from:",
      "  1 ENGL 1000",
      "  and",
      "    0.5 ENGL 1010",
      "    group 0.5 and one of:",
      "      0.5 ENGL 1009",
      "      0.5 ENGL 1100",
    ]);
  });

  it("joins courses around a bare 'and'", () => {
    expect(
      read(`
        1. 1.0 credit from: | 1.0
        MATH 1052 [1.0]
        > or
        MATH 1007 [0.5]
        > and
        MATH 1004 [0.5]`),
    ).toEqual([
      "group 1 1. 1.0 credit from:",
      "  1 MATH 1052",
      "  and",
      "    0.5 MATH 1007",
      "    0.5 MATH 1004",
    ]);
  });

  it("keeps advice and notes about courses as words", () => {
    expect(
      read(`
        1. 1.0 credit in free electives | 1.0
        > Students are encouraged to consider the following courses:
        BIOL 2001 [0.5]
        BIOL 2002 [0.5]
        Note: the following courses have minimum grade requirements:
        MATH 2000 [1.0]`),
    ).toEqual([
      "free_elective 1 1. 1.0 credit in free electives",
      "elective Note: Students are encouraged to consider the following courses: BIOL 2001, BIOL 2002",
      "elective Note: the following courses have minimum grade requirements: MATH 2000",
    ]);
  });

  it("keeps the choice that a header names before its list", () => {
    expect(
      read(`
        8. 1.5 credits from 4000-level MAAE or AERO, or: | 1.5
        COMP 4001 [0.5]`),
    ).toEqual([
      "group 1.5 8. 1.5 credits from 4000-level MAAE or AERO, or:",
      "  discipline_elective 4000-level MAAE or AERO",
      "  0.5 COMP 4001",
    ]);
  });

  it("reads courses with credits beside them in words", () => {
    expect(
      read(`
        1. 1.0 credit from: | 1.0
        > a. PHYS 4909 [1.0]
        > or
        > b. PHYS 4907 plus 0.5 credit 4000-level PHYS`),
    ).toEqual([
      "group 1 1. 1.0 credit from:",
      "  1 PHYS 4909",
      "  and",
      "    PHYS 4907",
      "    discipline_elective 0.5 0.5 credit 4000-level PHYS",
    ]);
  });

  it("keeps items without credits", () => {
    expect(
      read(`
        # C. Additional Requirements
        5. The Language requirement must be met.
        6. 0.0 credit in: | 0.0
        COMP 1300 [0.0]`),
    ).toEqual([
      "and C. Additional Requirements",
      "  elective 5. The Language requirement must be met.",
      "  group 6. 0.0 credit in:",
      "    COMP 1300",
    ]);
  });
});

describe("the tables of a program", () => {
  it("gives programs that share a table their own rows", () => {
    const rows = `
      1. 0.5 credit in: | 0.5
      For the policy stream in Human Rights:
      PSCI 4001 [0.5]
      For the policy stream in Security:
      PSCI 4002 [0.5]`;
    expect(
      pages(`<h3 id="a">Specialization (Human Rights) (20.0 credits)</h3>
        <h3 id="b">Specialization (Security) (20.0 credits)</h3>${table(rows)}`),
    ).toEqual([
      ["group 0.5 1. 0.5 credit in:", "  0.5 PSCI 4001"],
      ["group 0.5 1. 0.5 credit in:", "  0.5 PSCI 4002"],
    ]);
  });

  it("finds tables inside other elements", () => {
    const rows = table("1. 0.5 credit in COMP | 0.5");
    expect(pages(`<h3 id="a">A (4.0 credits)</h3><div><div>${rows}</div></div>`)).toEqual([
      ["discipline_elective 0.5 1. 0.5 credit in COMP"],
    ]);
  });

  it("makes a choice of two patterns for the whole degree", () => {
    const one = table("1. 1.0 credit in COMP | 1.0", "1.0");
    const two = table("1. 1.0 credit in MATH | 1.0", "1.0");
    expect(
      pages(`<h3 id="a">A (1.0 credits)</h3><h4>Normal Pattern</h4>${one}
        <h4>Research Pattern</h4>${two}`),
    ).toEqual([
      [
        "or_group 1 or",
        "  and Normal Pattern",
        "    discipline_elective 1 1. 1.0 credit in COMP",
        "  and Research Pattern",
        "    discipline_elective 1 1. 1.0 credit in MATH",
      ],
    ]);
  });

  it("puts replaced items into the degree that they are about", () => {
    const degree = table("1. 1.0 credit in COMP | 1.0\n2. 1.0 credit in MATH | 1.0", "2.0");
    const change = table("2. 1.0 credit in PHYS | 1.0");
    const [, stream] = pages(`<h3 id="a">Mathematics (2.0 credits)</h3>${degree}
      <h3 id="b">Stochastics (2.0 credits)</h3>
      <p>Item 2 in the Mathematics degree requirements are replaced by:</p>${change}`);
    expect(stream).toEqual([
      "discipline_elective 1 1. 1.0 credit in COMP",
      "discipline_elective 1 2. 1.0 credit in PHYS",
    ]);
  });

  it("keeps what the text under a table tells students", () => {
    const rows = table("1. 1.0 credit in COMP | 1.0", "1.0");
    expect(
      pages(`<h3 id="a">A (1.0 credits)</h3>${rows}
        <p>Note: BUSI courses must be taken at Sprott.</p><p>A fine program.</p>`),
    ).toEqual([
      [
        "and Requirements",
        "  discipline_elective 1 1. 1.0 credit in COMP",
        "elective Note: BUSI courses must be taken at Sprott.",
      ],
    ]);
  });
});
