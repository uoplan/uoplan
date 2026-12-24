import { describe, expect, it } from "vitest";

import { processRequirements } from "../../../catalogue/requirements.ts";
import type { ProgramRequirement } from "../../../catalogue/schema.ts";
import { parseProgramHtml } from "./programs.ts";

const header = (title: string) =>
  `<tr class="areaheader"><td colspan="2"><span class="courselistcomment areaheader">${title}</span></td><td class="hourscol"></td></tr>`;
const course = (code: string, credits: number) =>
  `<tr><td class="codecol"><a>${code}</a></td><td class="titlecol">A course</td><td class="hourscol">${credits}</td></tr>`;
const table = (...rows: string[]) =>
  `<table class="sc_courselist"><tbody>${rows.join("")}</tbody></table>`;

const parse = (body: string) =>
  processRequirements(
    parseProgramHtml(
      `<h1 class="page-title">Master of Arts</h1><h2>Navigation</h2>${body}`,
      "https://catalogue.uottawa.ca/en/graduate/master-arts/",
    ).requirements,
  );

/** "Thesis option[Compulsory Courses[ANT 5100]]" */
const show = (rules: ProgramRequirement[]): string =>
  rules
    .map((rule) => rule.code ?? `${rule.title}${rule.options ? `[${show(rule.options)}]` : ""}`)
    .join(", ");

describe("headings above the tables of a program", () => {
  it("are kept when they tell the tables apart", () => {
    const rules = parse(`
      <h2>Program requirements</h2>
      <h3>Master's with thesis</h3><p>For most students.</p>
      ${table(header("Compulsory Courses"), course("ANT 5100", 3), header("Thesis"), course("THM 7999", 0))}
      <h3>Master's with coursework</h3>
      ${table(header("Compulsory Courses"), course("ANT 5100", 3), course("ANT 5200", 3))}`);
    expect(show(rules)).toBe(
      "Master's with thesis[Compulsory Courses[ANT 5100], Thesis[THM 7999]], " +
        "Master's with coursework[Compulsory Courses[ANT 5100, ANT 5200]]",
    );
  });

  it("are left out when there is only one", () => {
    const rules = parse(`<h2>Course requirements</h2>
      ${table(header("Compulsory Courses"), course("ANT 5100", 3))}
      ${table(header("Optional Courses"), course("ANT 5200", 3))}`);
    expect(show(rules)).toBe("Compulsory Courses[ANT 5100], Optional Courses[ANT 5200]");
  });

  it("do not take the numbers of footnotes with them, but keep '1re année'", () => {
    const rules = parse(
      table(
        header("Compulsory Courses:<sup>1, 2</sup>"),
        course("ANT 5100", 3),
        header("1<sup>re</sup> année"),
        course("ANT 5200", 3),
      ),
    );
    expect(show(rules)).toBe("Compulsory Courses:[ANT 5100], 1re année[ANT 5200]");
  });
});
