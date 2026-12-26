import type { ProgramRule } from "@uoplan/data/schema";
import { describe, expect, it } from "vitest";
import { evaluateDegree, openNeeds } from "./evaluate.ts";
import type { Progress } from "./evaluate.ts";
import { catalogue, course, elective, evaluate, from, inSubject, take } from "./fixtures.ts";

const codes = (progress: Progress, at: number) =>
  progress.requirements[at].courses.map((c) => c.code);
const needed = (progress: Progress) => openNeeds(progress).map((n) => [n.credits, ...n.courses]);
const row = (title: string, more: Partial<ProgramRule> = {}): ProgramRule => ({
  type: "elective",
  title,
  ...more,
});
const under = (code: string): ProgramRule => ({ ...course(code), indented: true });

describe("kinds of rules", () => {
  it("course: takes that course, with credits from the catalogue when it has none", () => {
    const progress = evaluate([course("CSI 4900"), course("CSI 2110", 3)], take("CSI 2110"));
    expect(progress).toMatchObject({ total: 9, done: 3, left: 6, complete: false, unused: [] });
    expect(needed(progress)).toEqual([[6, "CSI 4900"]]);
  });

  it("counts a co-op work term only where it is asked for", () => {
    const free = evaluate([elective(6), inSubject(3, "CSI")], take("CSI 2901"));
    expect(free).toMatchObject({ done: 0, left: 9, unused: ["CSI 2901"] });
    const asked = evaluate([course("CSI 2901", 3), elective(3)], take("CSI 2901"));
    expect(asked).toMatchObject({ done: 3, left: 3, unused: [] });
  });

  it("group: takes enough of the listed courses", () => {
    const progress = evaluate([from(6, "CSI 1100,CSI 1200,CSI 1300")], take("CSI 1200,MAT 1100"));
    expect(progress).toMatchObject({ done: 3, left: 3, unused: ["MAT 1100"] });
    expect(needed(progress)).toEqual([[3, "CSI 1100", "CSI 1300"]]);
  });

  it("group: asks for each course when none can be left out", () => {
    expect(needed(evaluate([from(6, "CSI 1100,CSI 1200")], []))).toEqual([
      [3, "CSI 1100"],
      [3, "CSI 1200"],
    ]);
  });

  it("pick: takes courses of several subjects", () => {
    const rule: ProgramRule = {
      type: "pick",
      title: "6 units in computer science or history",
      credits: 6,
      options: [
        { type: "discipline_elective", subjects: [{ subject: "CSI", levels: [4000] }] },
        { type: "discipline_elective", subjects: [{ subject: "HIS" }] },
        course("MAT 3341"),
      ],
    };
    const progress = evaluate([rule], take("CSI 2110,CSI 4100,MAT 3341"));
    expect(progress).toMatchObject({ complete: true, unused: ["CSI 2110"] });
  });

  it("electives: by level, by faculty, and leaving subjects out", () => {
    const progress = evaluate(
      [
        inSubject(3, "CSI", [3000, 4000]),
        { type: "faculty_elective", credits: 3, title: "3 units", faculty: "Faculty of Arts" },
        { type: "non_discipline_elective", credits: 3, title: "3 units", except: ["CSI", "HIS"] },
        elective(3),
      ],
      take("CSI 1100,CSI 3100,HIS 1100,MAT 1100"),
    );
    expect([0, 1, 2, 3].map((i) => codes(progress, i))).toEqual([
      ["CSI 3100"],
      ["HIS 1100"],
      ["MAT 1100"],
      ["CSI 1100"],
    ]);
  });

  it("options group: goes with the option the courses fit", () => {
    const option = (n: number, ...options: ProgramRule[]): ProgramRule => ({
      type: "and",
      title: `Option ${n}:`,
      options,
    });
    const rules: ProgramRule[] = [
      {
        type: "options_group",
        title: "One option from the following:",
        credits: 6,
        options: [
          option(1, under("MAT 1320"), under("MAT 1322")),
          // The catalogue's rows after the options end up in the last one.
          option(2, under("MAT 1330"), under("MAT 1332"), course("CSI 1100")),
        ],
      },
    ];
    expect(evaluate(rules, []).requirements[0]).toMatchObject({ kind: "one", chosen: 0 });
    const progress = evaluate(rules, take("MAT 1330"));
    expect(progress.requirements[0]).toMatchObject({ chosen: 1, credits: 6, done: 3 });
    expect(needed(progress)).toEqual([
      [3, "MAT 1332"],
      [3, "CSI 1100"],
    ]);
  });

  it("or group: takes either side, also when one is several courses", () => {
    const rules: ProgramRule[] = [
      {
        type: "or_group",
        options: [
          course("CSI 4900"),
          {
            type: "and",
            title: "Alternative",
            // The third row only comes after it on the page.
            options: [course("CSI 4100"), course("CSI 4200"), course("MAT 1100")],
          },
        ],
      },
    ];
    expect(evaluate(rules, take("CSI 4100,CSI 4200"))).toMatchObject({ total: 9, left: 3 });
    expect(evaluate(rules, take("CSI 4900,MAT 1100"))).toMatchObject({ complete: true });
  });

  it("courses without credits have to be taken all the same", () => {
    expect(evaluate([course("SEM 1000", 0)], [])).toMatchObject({ left: 0, complete: false });
    expect(evaluate([course("SEM 1000", 0)], take("SEM 1000"))).toMatchObject({ complete: true });
  });

  it("requirements in words are left to the student", () => {
    const progress = evaluate([row("12. The language requirement must be met")], []);
    expect(progress).toMatchObject({ total: 0, requirements: [{ kind: "check" }] });
  });
});

describe("how catalogue pages are laid out", () => {
  it("reads rows indented under a row as its choices", () => {
    const rules = [row("3 units from", { credits: 3 }), under("CSI 1100"), under("CSI 1200")];
    expect(needed(evaluate(rules, []))).toEqual([[3, "CSI 1100", "CSI 1200"]]);
  });

  it("does not add up a smaller alternative under free electives", () => {
    const rules = [
      row("39 elective course units", { credits: 39 }),
      row("9 elective course units plus a minor", { credits: 9, indented: true }),
    ];
    expect(evaluate(rules, []).total).toBe(39);
  });

  it('joins "or" rows to the row before', () => {
    const rules: ProgramRule[] = [
      {
        type: "group",
        title: "1. 6.0 credits in:",
        credits: 6,
        options: [
          under("MAT 1320"),
          row("or MAT 1330 [3.0] Calculus for Biology", { credits: 3, indented: true }),
          under("CSI 1100"),
        ],
      },
    ];
    expect(evaluate(rules, take("MAT 1320,MAT 1330"))).toMatchObject({ done: 3 });
    expect(evaluate(rules, take("MAT 1330,CSI 1100"))).toMatchObject({ complete: true });
  });

  it("uses the lists printed at the end", () => {
    const rules = [
      course("CSI 1100"),
      row("3 optional course units from the list of optional courses", { credits: 3 }),
      ...["HIS 2100", "HIS 2200", "HIS 2300"].map((code) => course(code, 3)),
    ];
    const progress = evaluate(rules, take("CSI 1100,HIS 1100"));
    expect(progress).toMatchObject({ total: 6, unused: ["HIS 1100"] });
    expect(needed(progress)).toEqual([[3, "HIS 2100", "HIS 2200", "HIS 2300"]]);
  });

  it("reads subjects that do not count", () => {
    const rule: ProgramRule = {
      type: "discipline_elective",
      title: "9. 3.0 credits in electives not in CSI",
      credits: 3,
      subjects: [{ subject: "CSI" }],
    };
    expect(codes(evaluate([rule], take("CSI 1100,HIS 1100")), 0)).toEqual(["HIS 1100"]);
  });

  it("fills up to the total in the program's name", () => {
    const programs = [{ id: "p", title: "B.A. (12.0 credits)", rules: [course("CSI 1100")] }];
    const progress = evaluateDegree({ programs, taken: take("CSI 1100,HIS 1100"), catalogue });
    expect(progress).toMatchObject({ total: 12, done: 6, left: 6 });
  });
});

describe("where courses go", () => {
  it("puts them to their most specific use", () => {
    const rules = [
      elective(3),
      inSubject(3, "CSI"),
      from(3, "CSI 1100,CSI 1200"),
      course("CSI 1100"),
    ];
    const progress = evaluate(rules, take("CSI 1100"));
    expect(codes(progress, 3)).toEqual(["CSI 1100"]);
  });

  it("moves a course to make room for another", () => {
    const rules = [
      from(3, "CSI 1100,CSI 1200"),
      from(3, "CSI 1200,CSI 1300"),
      from(3, "CSI 1300,CSI 1100"),
    ];
    expect(evaluate(rules, take("CSI 1100,CSI 1200,CSI 1300")).complete).toBe(true);
  });

  it("accepts the other language and old codes", () => {
    const rules = [course("CSI 2110"), course("CSI 1100")];
    expect(evaluate(rules, take("CSI 2510,OLD 1000")).complete).toBe(true);
    const oneLanguage = { ...catalogue, languageTwins: false };
    expect(evaluate(rules, take("CSI 2510"), { catalogue: oneLanguage }).unused).toEqual([
      "CSI 2510",
    ]);
  });

  it("counts a course once, unless it can be repeated", () => {
    expect(evaluate([elective(6)], take("CSI 1100,CSI 1100"))).toMatchObject({ done: 3 });
    expect(evaluate([elective(6)], take("FLS 2581,FLS 2581"))).toMatchObject({ done: 6 });
    expect(evaluate([elective(6)], take("OPT 1XXX,OPT 1XXX"))).toMatchObject({ done: 6 });
  });

  it("prefers finished courses to planned ones", () => {
    const taken = [...take("CSI 1100", "planned"), ...take("CSI 1200")];
    expect(evaluate([inSubject(3, "CSI")], taken)).toMatchObject({ done: 3, unused: ["CSI 1100"] });
  });

  it("follows the student's choice", () => {
    const rules = [course("CSI 1100"), elective(3)];
    const id = evaluate(rules, []).requirements[1].id;
    const progress = evaluate(rules, take("CSI 1100"), { assigned: { "CSI 1100": id } });
    expect(codes(progress, 1)).toEqual(["CSI 1100"]);
    expect(needed(progress)).toEqual([[3, "CSI 1100"]]);
  });
});

describe("several programs", () => {
  const degree = { id: "d", title: "D", rules: [course("CSI 1100"), elective(9)] };
  const minor = { id: "m", title: "M", rules: [course("HIS 1100"), inSubject(3, "HIS")] };

  it("counts a course for both and fits the minor in the electives", () => {
    const programs = [degree, minor];
    const progress = evaluateDegree({ programs, taken: take("HIS 1100"), catalogue });
    expect(progress).toMatchObject({ total: 12, done: 3, left: 9, unused: [] });
    expect(progress.requirements.map((r) => [r.title, r.done])).toEqual([
      ["D", 3],
      ["M", 3],
    ]);
  });

  it("adds what does not fit", () => {
    const programs = [{ ...degree, rules: [course("CSI 1100"), elective(3)] }, minor];
    expect(evaluateDegree({ programs, taken: [], catalogue }).total).toBe(9);
  });
});
