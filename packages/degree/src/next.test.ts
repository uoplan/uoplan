import type { Requires, RequiresFile } from "@uoplan/data/schema";
import { describe, expect, it } from "vitest";
import { catalogue, course, elective, evaluate, from, inSubject, take } from "./fixtures.ts";
import { immersionProgress } from "./immersion.ts";
import { opensDoorTo, prerequisiteStatus, studentRecord } from "./prerequisites.ts";
import { suggestCourses } from "./suggest.ts";

const needs = (code: string) => ({ type: "course" as const, code });
const other = (kind?: "permission" | "language" | "recommended"): Requires => ({
  type: "other",
  text: "…",
  ...(kind && { kind }),
});
const record = studentRecord(
  [...take("CSI 1100,MAT 1820"), ...take("CSI 2110", "planned")],
  catalogue,
);
const met = (rule: Requires) => prerequisiteStatus(rule, record).met;
const all = (...of: Requires[]): Requires => ({ type: "all", of });
const any = (...of: Requires[]): Requires => ({ type: "any", of });

describe("prerequisiteStatus", () => {
  it("looks for courses, in either language", () => {
    expect(met(needs("CSI 1100"))).toBe("yes");
    expect(met(needs("MAT 1420"))).toBe("yes");
    expect(met(needs("CSI 2110"))).toBe("planned");
    expect(met(needs("CSI 3120"))).toBe("no");
  });

  it("counts a course of the same term only where the catalogue lets it", () => {
    const now = studentRecord([], catalogue, ["MAT 1820"]);
    expect(prerequisiteStatus({ ...needs("MAT 1420"), sameTerm: true }, now).met).toBe("planned");
    expect(prerequisiteStatus(needs("MAT 1420"), now).met).toBe("no");
    expect(met({ ...needs("CSI 3120"), sameTerm: true })).toBe("no");
  });

  it("combines them", () => {
    expect(met(all(needs("CSI 1100"), needs("CSI 2110")))).toBe("planned");
    expect(met(all(needs("CSI 1100"), needs("CSI 3120")))).toBe("no");
    expect(met(any(needs("CSI 1100"), needs("CSI 3120")))).toBe("yes");
    expect(prerequisiteStatus(all(needs("CSI 1100")), record).of[0].met).toBe("yes");
  });

  it("does not know what only a person can tell", () => {
    expect(met(other("language"))).toBe("unknown");
    expect(met(other())).toBe("unknown");
    expect(met(other("recommended"))).toBe("yes");
    expect(met(any(needs("CSI 1100"), other("language")))).toBe("yes");
    expect(met(any(needs("CSI 3120"), other("language")))).toBe("unknown");
    expect(met(all(needs("CSI 3120"), other("language")))).toBe("no");
  });

  it("does not count on special permission", () => {
    expect(met(any(needs("CSI 3120"), other("permission")))).toBe("no");
    expect(met(other("permission"))).toBe("unknown");
  });

  it("adds up credits", () => {
    const credits = (n: number, limits = {}): Requires => ({
      type: "credits",
      credits: n,
      ...limits,
    });
    expect(met(credits(6))).toBe("yes");
    expect(met(credits(9))).toBe("planned");
    expect(met(credits(12))).toBe("no");
    expect(met(credits(6, { subjects: [{ subject: "CSI" }] }))).toBe("planned");
    expect(met(credits(3, { levels: [3000] }))).toBe("no");
    expect(met(credits(3, { courses: ["MAT 1420"] }))).toBe("yes");
  });
});

const requires: RequiresFile = {
  "CSI 2110": needs("CSI 1200"),
  "CSI 3120": all(needs("CSI 1200"), needs("CSI 2110")),
  "CSI 2120": needs("CSI 1100"),
  "MAT 4100": other("language"),
};

it("opensDoorTo lists the courses that ask for one", () => {
  expect(opensDoorTo(requires, "CSI 1200")).toEqual(["CSI 2110", "CSI 3120"]);
});

describe("suggestCourses", () => {
  const rules = [
    ...["CSI 1200", "CSI 2110", "CSI 3120", "CSI 2120"].map((code) => course(code)),
    from(3, "MAT 1100,MAT 4100"),
    inSubject(3, "HIS"),
    elective(3),
  ];
  const suggest = (offered: string, french = false) => {
    const taken = take("CSI 1100");
    return suggestCourses({
      progress: evaluate(rules, taken),
      record: studentRecord(taken, catalogue),
      requires,
      offered: offered.split(","),
      french,
    });
  };

  it("ranks what can be taken now", () => {
    const offered =
      "HIS 1100,HIS 5100,MAT 4100,MAT 1100,CSI 3120,CSI 2120,CSI 1200,CSI 1100,SEM 1000";
    expect(suggest(offered).map((s) => [s.code, s.prerequisites])).toEqual([
      ["CSI 1200", "yes"],
      ["CSI 2120", "yes"],
      ["MAT 1100", "yes"],
      ["HIS 1100", "yes"],
      ["MAT 4100", "unknown"],
    ]);
  });

  it("suggests one language of a course", () => {
    const codes = (french: boolean) => suggest("HIS 1500,HIS 1100", french).map((s) => s.code);
    expect(codes(false)).toEqual(["HIS 1100"]);
    expect(codes(true)).toEqual(["HIS 1500"]);
  });
});

describe("immersionProgress", () => {
  it("counts courses in French, without beginners' French and the final test", () => {
    const progress = immersionProgress(
      take("HIS 1500,HIS 1100,HIS 3700,FLS 2512,FLS 3500,FLS 2513"),
    );
    expect(progress.counted).toEqual(["FLS 2513", "HIS 1500", "HIS 3700"]);
    expect(progress.firstYear.courses).toBe(1);
    expect(progress.upperYears.courses).toBe(1);
  });

  it("limits the courses that go with another", () => {
    const progress = immersionProgress(
      take("FLS 2581,FLS 2581,FLS 2581,FLS 3581,FLS 3581,FLS 4581"),
    );
    expect(progress.counted).toHaveLength(4);
    expect(progress.tooMany).toEqual(["FLS 2581", "FLS 4581"]);
  });

  it("is complete with 14 courses, or 12 for nurses", () => {
    const numbers = [1500, 1501, 2500, 2501, 2502, 2503, 2504, 2505, 2506, 2507, 3500, 3501];
    const twelve = take(numbers.map((n) => `HIS ${n}`).join(","));
    expect(immersionProgress(twelve).complete).toBe(false);
    expect(immersionProgress(twelve, true).complete).toBe(true);
  });
});
