import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

import type { Program, ProgramRequirement } from "../../../catalogue/schema.ts";
import { parseProgramPage } from "./parsePrograms.ts";
import { readRule } from "./parseRule.ts";

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, "../__fixtures__");

/** With the ones inside other rules. */
function countRules(programs: Program[]): number {
  const count = (rules: ProgramRequirement[]): number =>
    rules.reduce((sum, rule) => sum + 1 + count(rule.options ?? []), 0);
  return count(programs.flatMap((program) => program.requirements));
}

const url = "https://calendar.carleton.ca/undergrad/undergradprograms/x/";
const subjects = new Set(["AFRI", "ANTH", "CHST", "FYSM", "PHYS", "SOCI", "COMP", "CHEM"]);
const code = (text: string) =>
  `<tr><td class="codecol"><div style="margin-left: 20px;">${text}</div></td><td>T</td><td class="hourscol"></td></tr>`;
const orRow = (text: string) =>
  `<tr class="orclass"><td class="codecol orclass"><div style="margin-left: 20px;">or ${text}</div></td><td colspan="2">T</td></tr>`;
const comment = (text: string, hours = "", rowClass = "", cls = "courselistcomment") =>
  `<tr class="${rowClass}"><td colspan="2"><span class="${cls}">${text}</span></td><td class="hourscol">${hours}</td></tr>`;
const table = (...rows: string[]) => `<table class="sc_courselist">${rows.join("")}</table>`;
const parse = (...rows: string[]) =>
  parseProgramPage(`<h3 id="p">P (20.0 credits)</h3>${table(...rows)}`, url, subjects).programs[0]
    ?.requirements;
const course = (value: string, credits = 0.5) => ({ type: "course", code: value, credits });

describe("parseProgramPage", () => {
  it("parses multiple anchored programs from one CourseLeaf page", async () => {
    const html = await readFile(join(fixtures, "calendar.programs.computerscience.html"), "utf8");
    const result = parseProgramPage(
      html,
      "https://calendar.carleton.ca/undergrad/undergradprograms/computerscience/",
    );

    expect(result.programs.length).toBeGreaterThan(10);
    const honours = result.programs.find(
      (program) => program.slug === "computerscience#Computer_Science__BCS_Honours",
    );
    expect(honours?.title).toBe("Computer Science B.C.S. Honours (20.0 credits)");
    expect(honours?.url).toBe(
      "https://calendar.carleton.ca/undergrad/undergradprograms/computerscience/#Computer_Science__BCS_Honours",
    );
    const firstSection = honours?.requirements[0];
    expect(firstSection).toMatchObject({
      type: "and",
      title: "A. Credits Included in the Major CGPA (9.0 credits)",
    });
    expect(firstSection?.options?.[0]).toMatchObject({
      type: "group",
      title: "1. 6.5 credits in:",
      credits: 6.5,
      options: expect.arrayContaining([
        expect.objectContaining({ type: "course", code: "COMP 1405", credits: 0.5 }),
        expect.objectContaining({ type: "course", code: "COMP 1406", credits: 0.5 }),
      ]),
    });
    expect(honours?.requirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "and",
          title: "B. Credits Not Included in the Major CGPA (11.0 credits)",
        }),
      ]),
    );
    expect(countRules(result.programs)).toBeGreaterThan(100);
    expect(result.unparsed.length).toBeLessThan(40);
  });

  it("parses structurally different engineering and arts pages", async () => {
    const engineeringHtml = await readFile(
      join(fixtures, "calendar.programs.engineering.html"),
      "utf8",
    );
    const englishHtml = await readFile(join(fixtures, "calendar.programs.english.html"), "utf8");

    const engineering = parseProgramPage(
      engineeringHtml,
      "https://calendar.carleton.ca/undergrad/undergradprograms/engineering/",
    );
    const english = parseProgramPage(
      englishHtml,
      "https://calendar.carleton.ca/undergrad/undergradprograms/english/",
    );

    expect(engineering.programs.length).toBeGreaterThan(5);
    expect(english.programs.length).toBeGreaterThan(2);
    expect(engineering.unparsed.length).toBeGreaterThanOrEqual(0);
    expect(english.unparsed.length).toBeGreaterThanOrEqual(0);
  });

  it("parses archived program pages without dropping requirements", async () => {
    const html = await readFile(
      join(fixtures, "calendar.archive-2014-2015.programs.computerscience.html"),
      "utf8",
    );
    const result = parseProgramPage(
      html,
      "https://calendar.carleton.ca/calendars/2014-2015/undergrad/undergradprograms/computerscience/",
    );

    expect(result.programs.length).toBeGreaterThan(5);
    expect(countRules(result.programs)).toBeGreaterThan(50);
  });
});

describe("readRule", () => {
  it("parses discipline electives at and above a level", () => {
    expect(readRule("0.5 credit in COMP at the 2000-level or above", 0.5).requirement).toEqual({
      type: "discipline_elective",
      title: "0.5 credit in COMP at the 2000-level or above",
      credits: 0.5,
      disciplineLevels: [{ discipline: "COMP", levels: [2000, 3000, 4000] }],
    });
  });

  it("parses free electives", () => {
    expect(readRule("1.0 credit in free electives", 1).requirement).toEqual({
      type: "free_elective",
      title: "1.0 credit in free electives",
      credits: 1,
    });
  });

  it("treats credit-from list headers as parsed groups", async () => {
    const html = await readFile(join(fixtures, "calendar.programs.computerscience.html"), "utf8");
    const result = parseProgramPage(
      html,
      "https://calendar.carleton.ca/undergrad/undergradprograms/computerscience/",
    );

    expect(result.unparsed).not.toContain("2. 1.0 credit from:");
  });

  it("falls back safely for prose that cannot be machine parsed", () => {
    expect(readRule("5.0 credits in Breadth Electives", 5).requirement).toEqual({
      type: "elective",
      title: "5.0 credits in Breadth Electives",
      credits: 5,
    });
  });
});

describe("CourseLeaf row and heading shapes", () => {
  it("requires both halves of an & row and accepts either side of a / row", () => {
    expect(
      parse(
        code("PHYS 1007 [0.5]<br/> &amp; PHYS 1008 [0.5]"),
        code("AFRI 4003/CHST 4003 [0.5]"),
        code("PHYS 3100/4003 [0.5]"),
      ),
    ).toMatchObject([
      course("PHYS 1007"),
      course("PHYS 1008"),
      { type: "or_group", options: [course("AFRI 4003"), course("CHST 4003")] },
      { type: "or_group", options: [course("PHYS 3100"), course("PHYS 4003")] },
    ]);
  });

  it("folds or rows into the row above", () => {
    expect(
      parse(
        code("AFRI 1001 [0.5]<br/> &amp; AFRI 1002 [0.5]"),
        orRow("FYSM 1901 [1.0]"),
        orRow("COMP 1005 [0.5]"),
      ),
    ).toMatchObject([
      {
        type: "or_group",
        credits: 1,
        options: [
          { type: "and", options: [course("AFRI 1001"), course("AFRI 1002")] },
          course("FYSM 1901", 1),
          course("COMP 1005"),
        ],
      },
    ]);
  });

  it("groups the choices under a titled list header styled as an area header", () => {
    expect(
      parse(
        comment("c. 1.0 credit from: Regional History", "1.0", "areaheader"),
        code("AFRI 1001 [0.5]"),
        comment("&amp; AFRI 1002 [0.5] Introduction", "", "", "courselistcomment commentindent"),
        orRow("FYSM 1901 [1.0]"),
        comment(
          "1.5 credits from the following, including at least 0.5 credit in COMP:",
          "1.5",
          "areaheader",
        ),
        code("COMP 1005 [0.5]"),
      ),
    ).toMatchObject([
      {
        type: "group",
        credits: 1,
        options: [
          { type: "and", options: [course("AFRI 1001"), course("AFRI 1002")] },
          course("FYSM 1901", 1),
        ],
      },
      { type: "group", credits: 1.5, options: [course("COMP 1005")] },
    ]);
  });

  it("does not read list numbers or course levels as credits", () => {
    expect(
      parse(comment("3. 7.5 credits in: the Specialization"), comment("or 4000-level COMP")),
    ).toMatchObject([{ credits: 7.5, options: [{ type: "discipline_elective" }] }]);
    expect(parse(comment("or 4000-level COMP"))?.[0]).not.toHaveProperty("credits");
  });

  it("treats 'not in' subjects as exclusions and ignores words that are not subjects", () => {
    expect(
      parse(
        comment("8. 6.0 credits not in ANTH or SOCI", "6.0"),
        comment("9. 0.5 credit in Science Faculty Electives (not CHEM)", "0.5"),
        comment("B. Credits Not Included in the Major CGPA (9.0 credits)", "9.0"),
        comment("10. 2.5 credits in electives, not in Approved CCJ Electives", "2.5"),
      ),
    ).toMatchObject([
      { type: "non_discipline_elective", excluded_disciplines: ["ANTH", "SOCI"] },
      { type: "non_discipline_elective", excluded_disciplines: ["CHEM"] },
      { type: "and", options: [{ type: "elective", credits: 2.5 }] },
    ]);
  });

  it("starts a program at any heading that states its credits", () => {
    const { programs } = parseProgramPage(
      `<h3 id="A">A (20.0 credits)</h3>${table(code("COMP 1005 [0.5]"))}
       <h4 id="B">B Stream (20.0 credits)</h4>${table(code("COMP 1006 [0.5]"))}
       <h4>Notes</h4>${table(code("COMP 1405 [0.5]"))}
       <h3>Minor in C (4.0 credits)</h3>${table(code("COMP 1406 [0.5]"))}`,
      url,
    );
    expect(programs.map((p) => [p.slug, p.requirements.length])).toEqual([
      ["x#A", 1],
      ["x#B", 2],
      ["x#Minor_in_C", 1],
    ]);
  });
});

describe("what a page prints outside the tables of its programs", () => {
  const program = '<h3 id="A">Greek B.A. (4.0 credits)</h3>';
  const parsePage = (html: string) => parseProgramPage(html, url).programs;

  it("a list after the last program belongs to all that name it", () => {
    const rows = (credits: string) =>
      table(comment(`1. ${credits} credits from Approved Classics Electives`, credits));
    const programs = parsePage(
      `<div id="textcontainer">${program}${rows("4.0")}<h3 id="B">Minor in Greek (3.0 credits)</h3>${rows("3.0")}
       <h3>Approved Classics Electives</h3>${table(code("CLCV 2008 [0.5]"), code("CLCV 2009 [0.5]"))}</div>`,
    );
    expect(programs).toHaveLength(2);
    for (const { requirements } of programs) {
      expect(requirements.at(-1)).toMatchObject({
        title: "List: Approved Classics Electives",
        options: [{ code: "CLCV 2008" }, { code: "CLCV 2009" }],
      });
    }
  });

  it("the regulations tab holds no programs", () => {
    const programs = parsePage(
      `<div id="textcontainer">${program}${table(code("CLCV 2008 [0.5]"))}</div>
       <div id="regulationstextcontainer"><h3 id="R">Work Term (2.0 credits)</h3>${table(code("COOP 1000 [0.5]"))}</div>`,
    );
    expect(programs.map((p) => p.slug)).toEqual(["x#A"]);
  });

  it("'from the list in Item 2' takes the courses of that item", () => {
    const [{ requirements }] = parsePage(
      program +
        table(
          comment("1. 0.5 credit from:", "0.5"),
          code("CLCV 2008 [0.5]"),
          code("CLCV 2009 [0.5]"),
          comment("2. 1.0 credit from the list in Item 1", "1.0"),
        ),
    );
    expect(JSON.stringify(requirements.at(-1))).toContain("CLCV 2009");
  });
});
