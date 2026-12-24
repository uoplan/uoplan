/** Rows as the catalogues print them, and what a reader makes of them. */

import type { ProgramRule } from "@uoplan/data/schema";
import { describe, expect, it } from "vitest";
import { catalogue, course, from, inSubject } from "./fixtures.ts";
import { readProgram } from "./read.ts";
import type { Part } from "./read.ts";

const row = (title: string, credits?: number, more: Partial<ProgramRule> = {}): ProgramRule => ({
  type: "elective",
  title,
  ...(credits !== undefined && { credits }),
  ...more,
});
const under = (code: string): ProgramRule => ({ ...course(code), indented: true });
const all = (codes: string) => codes.split(",").map((code) => course(code.trim()));
const section = (title: string, ...options: ProgramRule[]): ProgramRule => ({
  type: "and",
  title,
  options,
});
const options = (credits: number, ...choices: ProgramRule[]): ProgramRule => ({
  type: "options_group",
  title: "One option from the following:",
  credits,
  options: choices,
});

const read = (rules: ProgramRule[], title = "Program") =>
  readProgram({ id: "p", title, rules }, catalogue);

/** "6(3 CSI 1100, 3 CSI 1200|CSI 1300)", with "or" between the choices of a part. */
function show(part: Part): string {
  if (part.kind === "note") return "note";
  if (part.kind === "slot") {
    const filters = part.filters.map((filter) =>
      filter.approval ? "?" : (filter.subjects?.map((s) => s.subject).join("/") ?? "any"),
    );
    return `${part.credits} ${[...part.courses, ...filters].join("|")}`;
  }
  return `${part.credits}(${part.parts.map(show).join(part.kind === "one" ? " or " : ", ")})`;
}
/** The first part of a program. */
const first = (rules: ProgramRule[]): Part => {
  const program = read(rules);
  return "parts" in program ? program.parts[0] : program;
};
const shown = (rules: ProgramRule[], title?: string) => show(read(rules, title));

describe("pathways printed one after the other", () => {
  it("are a choice when the headings start over", () => {
    const rules = [
      section("Compulsory Courses", ...all("CSI 5100"), inSubject(6, "CSI")),
      section("Thesis", course("SEM 1000")),
      section("Compulsory Courses", ...all("CSI 5100"), inSubject(15, "CSI")),
      section("Research Paper", course("CSI 4900")),
    ];
    const choice = first(rules);
    expect(choice).toMatchObject({
      kind: "one",
      credits: 9,
      parts: [
        { title: "Thesis", credits: 9 },
        { title: "Research Paper", credits: 24 },
      ],
    });
  });

  it("have the rows for everyone before and after them", () => {
    const rules = [
      section("Core Courses", ...all("CSI 5100,CSI 5200,CSI 5300")),
      section("Compulsory Courses", ...all("MAT 5100,MAT 5200")),
      section("Compulsory Courses", ...all("HIS 5100,HIS 5200")),
      section("Compulsory Courses: 1", course("FLS 5100")),
    ];
    expect(shown(rules)).toBe(
      "18(9(3 CSI 5100, 3 CSI 5200, 3 CSI 5300), " +
        "6(6(3 MAT 5100, 3 MAT 5200) or 6(3 HIS 5100, 3 HIS 5200)), 3(3 FLS 5100))",
    );
  });

  it("are a choice under the headings above their tables", () => {
    const rules = [
      section("Thesis option", section("Compulsory", course("CSI 5100")), section("Thesis")),
      section("Coursework option", section("Compulsory", ...all("CSI 5200,CSI 5300"))),
    ];
    expect(read(rules)).toMatchObject({
      credits: 3,
      parts: [{ kind: "one", parts: [{ title: "Thesis option" }, { title: "Coursework option" }] }],
    });
  });

  it("are not years, or the two halves of a combined program", () => {
    const years = [
      section("Year 1", section("Fall Term", course("CSI 1100"))),
      section("Year 2", section("Fall Term", course("CSI 2100"))),
    ];
    expect(read(years).credits).toBe(6);
    const halves = [
      section("Optional courses", from(12, "CSI 1100,CSI 1200,CSI 1300,CSI 1400")),
      section("Compulsory courses", ...all("CSI 2100,CSI 2200")),
      section("Optional courses", from(3, "HIS 1100,HIS 1200")),
    ];
    expect(read(halves).credits).toBe(21);
  });

  it("are not looked for past the total of the program", () => {
    const rules = [
      section("Compulsory courses", ...all("CSI 1100,CSI 1200")),
      section("Compulsory courses", ...all("CSI 1100,CSI 1300")),
    ];
    expect(read(rules, "Program (6.0 credits)").credits).toBe(6);
  });
});

describe("profiles", () => {
  const profiles = [
    section("Theory:", ...all("HIS 2100,HIS 2200")),
    section("Practice:", ...all("HIS 3100,HIS 3200")),
  ];

  it("are the choices of the row that asks for one of them", () => {
    const rules = [course("HIS 1100"), row("6 units from one of the profiles below", 6)];
    expect(shown([...rules, ...profiles])).toBe(
      "9(3 HIS 1100, 6(6(3 HIS 2100, 3 HIS 2200) or 6(3 HIS 3100, 3 HIS 3200)))",
    );
  });

  it("can have lost their headings", () => {
    const rules = [
      row("6 units from one of the two profiles: Theory or Practice", 6),
      ...all("HIS 2100"),
      inSubject(3, "HIS"),
      ...all("HIS 3100"),
      from(3, "MAT 1100,MAT 1200"),
    ];
    expect(shown(rules)).toBe("6(6(6(3 HIS 2100, 3 HIS) or 6(3 HIS 3100, 3 MAT 1100|MAT 1200)))");
  });
});

describe("lists of courses to choose from", () => {
  const elective = row("3 optional units from the list of optional courses", 3);

  it("are not required, whether at the end or repeated after each pathway", () => {
    const list = section("Modern History:", ...all("HIS 2100,HIS 2200,HIS 2300,HIS 2400"));
    const thesis = [section("Compulsory", course("HIS 5100"), elective), section("Thesis")];
    const paper = [section("Compulsory", course("HIS 5100"), elective, elective)];
    expect(read([...thesis, list]).credits).toBe(6);
    expect(read([...thesis, list, ...paper, list])).toMatchObject({
      credits: 6,
      parts: [{ kind: "one", parts: [{ credits: 6 }, { credits: 9 }] }],
    });
  });

  it("are used by the row that names them, with what else is in them", () => {
    const rules = [
      section("Fourth year", row("3 elective units from the list of computing electives", 3)),
      section("Computing Electives:", course("CSI 2120"), {
        ...inSubject(0, "MAT"),
        title: "any course in mathematics (MAT)",
        credits: undefined,
      }),
      section("Fifth year", course("CSI 4100")),
    ];
    expect(shown(rules)).toBe("6(3(3 CSI 2120|MAT), 3(3 CSI 4100))");
  });

  it("can hold requirements: 'List A' with rows that ask for units", () => {
    const rules = [
      section("Compulsory courses", course("HIS 1100")),
      section("Optional courses", inSubject(3, "HIS")),
      section("List A: Traditions", from(3, "HIS 2100,HIS 2200")),
      section("List B: Content courses (minimum of 12 units)", ...all("HIS 3100,HIS 3200")),
    ];
    expect(read(rules).credits).toBe(9);
  });

  it("are the last rows of a section when their heading is lost", () => {
    const many = Array.from({ length: 6 }, (_, i) => `HIS ${5100 + i}`).join(",");
    const rules = [
      section("Optional courses", from(3, "HIS 2100,HIS 2200"), course("HIS 2300")),
      section("Thesis:", course("SEM 1000"), ...all(many)),
    ];
    expect(read(rules).credits).toBe(3);
  });

  it("go with their row when only the first of them is indented", () => {
    const list = all("HIS 2100,HIS 2200,HIS 2300,HIS 2400");
    const rules = [section("Electives", row("6 elective units", 6), under("HIS 1100"), ...list)];
    expect(read(rules).credits).toBe(6);
  });

  it("are words when three units are needed from each of them", () => {
    const list = (title: string, first: number) =>
      section(title, ...[0, 1, 2].map((i) => under(`HIS ${first + i}`)));
    const rules = [
      row("15 units in history (HIS)", 15),
      row("Of the 15 units, 3 must be taken in each of the following two lists:"),
      list("Theory:", 5100),
      list("Practice:", 5200),
    ];
    expect(shown(rules)).toBe("15(15 HIS, note, note, note)");
  });
});

describe("options", () => {
  it("take the rows that were cut from them", () => {
    const rules = [
      options(6, section("Option 1:")),
      ...all("HIS 2100,HIS 2200"),
      { type: "options_group", title: "Options", options: [section("Option 2:")] } as ProgramRule,
      ...all("HIS 3100,HIS 3200,HIS 3300"),
    ];
    expect(shown(rules)).toBe(
      "9(6(6(3 HIS 2100, 3 HIS 2200) or 6(3 HIS 3100, 3 HIS 3200)), 3 HIS 3300)",
    );
  });

  it("are any of their courses when they have too many", () => {
    const rules = [
      options(
        3,
        section("Option 1", course("CSI 1100")),
        section("Option 2", ...all("MAT 1100,MAT 1200")),
      ),
    ];
    expect(shown(rules)).toBe("3(3(3(3 CSI 1100) or 3 MAT 1100|MAT 1200))");
  });

  it("are unknown when they are missing", () => {
    expect(shown([options(6)])).toBe("6(6 ?)");
  });
});

describe("what a row asks", () => {
  it("'in each of the following categories' is worth all of them", () => {
    const parts = ["Asia", "Africa"].map((name) => row(`3 units: ${name}`, 3, { indented: true }));
    expect(read([row("3 units in each of the following areas:", 6), ...parts]).credits).toBe(6);
  });

  it("the levels of the row are those of each subject in it", () => {
    const rule: ProgramRule = {
      type: "pick",
      title: "6 units from the 3000-4000 level in history (HIS) or mathematics (MAT)",
      credits: 6,
      options: [
        { type: "discipline_elective", title: "Any HIS", subjects: [{ subject: "HIS" }] },
        { type: "discipline_elective", title: "Any MAT", subjects: [{ subject: "MAT" }] },
      ],
    };
    const slot = first([rule]);
    expect(slot).toMatchObject({ filters: [{ levels: [3000, 4000] }, { levels: [3000, 4000] }] });
  });

  it("courses to leave out are not choices", () => {
    const rule: ProgramRule = {
      type: "pick",
      title: "3 units in history (HIS), excluding HIS 1100",
      credits: 3,
      options: [
        { type: "discipline_elective", title: "Any HIS", subjects: [{ subject: "HIS" }] },
        course("HIS 1100"),
      ],
    };
    expect(shown([rule])).toBe("3(3 HIS)");
  });

  it("a footnote is not part of a heading, but the number of a year is", () => {
    const title = (text: string) => first([section(text, course("CSI 1100"))]).title;
    expect(title("Compulsory Courses: 1")).toBe("Compulsory Courses");
    expect(title("Thesis (12 units) 2, 3")).toBe("Thesis (12 units)");
    expect(title("Year 1")).toBe("Year 1");
  });

  it("a program that is only words shows them, with the courses they name", () => {
    const rules = [
      row("The following courses are accepted:"),
      ...all("CSI 1100,CSI 1200,MAT 1100"),
    ];
    const more = [...rules, ...all("MAT 1200,MAT 1300")];
    expect(read(more)).toMatchObject({
      credits: 0,
      parts: [
        { kind: "note", title: "The following courses are accepted:" },
        { kind: "note", title: "CSI 1100, CSI 1200, MAT 1100, MAT 1200, MAT 1300" },
      ],
    });
  });
});

describe("combined programs", () => {
  it.each([
    ["Honours BSc Biology", 120],
    ["Baccalauréat spécialisé en sciences et Formation à l'enseignement", 126],
    ["Honours BSc and Master of Science", 126],
  ])("%s", (title, total) => {
    const years = [1, 2, 3, 4].map((year) => section(`Year ${year}`, inSubject(30, "CSI")));
    const rules = [...years, section("Formation", inSubject(6, "HIS"))];
    expect(read(rules, title).credits).toBe(total);
  });
});

describe("numbered requirements", () => {
  const lettered = (title: string, ...codes: string[]) =>
    ({ ...section(title, ...codes.map(under)) }) as ProgramRule;

  it("keep what is asked under 'a.' and 'b.' apart", () => {
    const rules = [
      row("3. 9 credits in: the Specialization", 9),
      lettered("a. 3 credits in: Theory", "HIS 1100", "HIS 1200"),
      lettered("b.6 credits in: Practice", "HIS 2100", "HIS 2200", "HIS 2300"),
    ];
    expect(shown([section("A. Major (9 credits)", rules[0]), ...rules.slice(1)])).toBe(
      "9(9(9(3 HIS 1100|HIS 1200, 6 HIS 2100|HIS 2200|HIS 2300)))",
    );
  });

  it("streams hold their 'i.' and 'ii.'", () => {
    const asking = (title: string, ...codes: string[]): ProgramRule => ({
      type: "group",
      title,
      credits: 3,
      options: codes.map(under),
    });
    const rule: ProgramRule = {
      type: "group",
      title: "6. 6 credits from:",
      credits: 6,
      options: [
        section(
          "a. Thesis pathway",
          asking("i. 3 credits from:", "HIS 1100", "HIS 1200"),
          asking("ii. 3 credits in:", "HIS 4100"),
        ),
        section(
          "b. Project pathway",
          { ...inSubject(3, "HIS"), title: "i. 3 credits in HIS", indented: true },
          asking("ii. 3 credits in:", "HIS 4200"),
        ),
      ],
    };
    expect(shown([rule])).toBe("6(6(6(3 HIS 1100|HIS 1200, 3 HIS 4100) or 6(3 HIS, 3 HIS 4200)))");
  });

  it("notes are never a pathway, and get no credits", () => {
    const note = "Note: the Honours Essay [3.0] pathway is for students who ask for 3 credits";
    const rules = [section("A. Major (3.0 credits)", course("HIS 1100")), row(note)];
    expect(shown(rules, "Program (6.0 credits)")).toBe("6(3(3 HIS 1100), note, 3 any)");
  });

  it("'sufficient free electives' take the credits that are left", () => {
    const rest: ProgramRule = {
      type: "free_elective",
      title: "8. Sufficient free electives to make 9.0 credits for the degree",
      credits: 6,
    };
    const rules = [section("A. Major (3.0 credits)", course("HIS 1100")), section("B. More", rest)];
    expect(shown(rules, "Program (9.0 credits)")).toBe("9(3(3 HIS 1100), 6(6 any))");
  });

  it("'3 credits in two of the areas' is worth 6", () => {
    const areas = ["Culture", "Humanities", "Sciences"].map((area) =>
      row(area, undefined, { indented: true }),
    );
    const title = "1. 3.0 credits in two of the three areas:";
    expect(read([{ type: "group", title, credits: 6, options: areas }]).credits).toBe(6);
  });

  it("a choice that needs approval stays beside the listed courses", () => {
    const approved = row("3 credits in an approved seminar", 3, { indented: true });
    const rule = from(3, "HIS 4100,HIS 4200");
    expect(shown([{ ...rule, options: [...rule.options!, approved] }])).toBe(
      "3(3 HIS 4100|HIS 4200|?)",
    );
  });

  it("two ways take the name printed above their headings", () => {
    const way = (name: string, code: string) =>
      section("", section(name), section("A. Major (3.0 credits)", course(code)));
    const options = [way("Normal Pattern", "HIS 1100"), way("Research Pattern", "HIS 1200")];
    expect(first([{ type: "or_group", title: "or", options }])).toMatchObject({
      kind: "one",
      parts: [{ title: "Normal Pattern" }, { title: "Research Pattern" }],
    });
  });

  it("without credits stay after the total", () => {
    const rules = [
      section("A. Major (3.0 credits)", course("HIS 1100")),
      section("C. Additional Requirements", row("5. The language requirement must be met.")),
    ];
    expect(shown(rules, "Program (3.0 credits)")).toBe("3(3(3 HIS 1100), 0(note))");
  });
});
