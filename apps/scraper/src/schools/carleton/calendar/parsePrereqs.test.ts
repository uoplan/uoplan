import { describe, expect, it } from "vitest";

import { parseCarletonPrereqs } from "./parsePrereqs.ts";

describe("parseCarletonPrereqs", () => {
  it("parses parenthesized course alternatives with trailing grade prose", () => {
    expect(parseCarletonPrereqs("(COMP 1006 or COMP 1406) with a minimum grade of C-.")).toEqual({
      type: "or_group",
      text: "COMP 1006 or COMP 1406",
      children: [
        { type: "course", code: "COMP 1006", text: "COMP 1006" },
        { type: "course", code: "COMP 1406", text: "COMP 1406" },
      ],
    });
  });

  it("parses course conjunctions", () => {
    expect(parseCarletonPrereqs("COMP 2401 and COMP 2402")).toEqual({
      type: "and_group",
      text: "COMP 2401 and COMP 2402",
      children: [
        { type: "course", code: "COMP 2401", text: "COMP 2401" },
        { type: "course", code: "COMP 2402", text: "COMP 2402" },
      ],
    });
  });

  it("classifies permission prose", () => {
    expect(parseCarletonPrereqs("Permission of the Department.")).toEqual({
      type: "non_course",
      text: "Permission of the Department",
      kind: "permission",
    });
  });

  it("classifies standing prose", () => {
    expect(parseCarletonPrereqs("Third-year standing")).toEqual({
      type: "non_course",
      text: "Third-year standing",
      kind: "standing",
    });
  });

  it("parses credit pools by discipline", () => {
    expect(parseCarletonPrereqs("4.0 credits in COMP")).toEqual({
      type: "non_course",
      text: "4.0 credits in COMP",
      credits: 4,
      disciplines: ["COMP"],
    });
  });

  it("keeps equivalent alternatives instead of dropping them", () => {
    expect(parseCarletonPrereqs("COMP 1006 or equivalent")).toEqual({
      type: "or_group",
      text: "COMP 1006 or equivalent",
      children: [
        { type: "course", code: "COMP 1006", text: "COMP 1006" },
        { type: "non_course", text: "equivalent", kind: "equivalent" },
      ],
    });
  });
});

describe("parseCarletonPrereqs clean-up", () => {
  const codes = (node: ReturnType<typeof parseCarletonPrereqs>): string[] => [
    ...(node?.code ? [node.code] : []),
    ...(node?.children ?? []).flatMap(codes),
  ];

  it.each([
    [
      "COMP 2401 with a minimum grade of C- and COMP 2402.",
      ["COMP 2401", "COMP 2402"],
      "and_group",
    ],
    [
      "ECOR 1031 or (ECOR 1041 and ECOR 1042), all with a minimum grade of C-.",
      ["ECOR 1031", "ECOR 1041", "ECOR 1042"],
      "or_group",
    ],
    [
      "grade of C or higher in ARAB 1010 or ARAB 1020 or permission of the School.",
      ["ARAB 1010", "ARAB 1020"],
      "or_group",
    ],
    [
      "ECON 1001 with a grade of C- or higher in each, and ECON 1002 with a grade of C- or higher.",
      ["ECON 1001", "ECON 1002"],
      "and_group",
    ],
  ])("removes only the grade phrase from %s", (text, expected, type) => {
    const node = parseCarletonPrereqs(text);
    expect(codes(node)).toEqual(expected);
    expect(node?.type).toBe(type);
    expect(JSON.stringify(node)).not.toMatch(/grade|"all"/);
  });

  it("does not turn a concurrency ban into a requirement", () => {
    expect(
      parseCarletonPrereqs(
        "This course may not be taken concurrently with ESLA 1300 or ESLA 1500.",
      ),
    ).toBeUndefined();
  });
});

/** "all(COMP 2401, any(COMP 2402~, "third-year standing"))": "~" if the same term will do. */
function show(node: ReturnType<typeof parseCarletonPrereqs>): string {
  if (!node) return "nothing";
  if (node.type === "course") return `${node.code}${node.sameTerm ? "~" : ""}`;
  const children = (node.children ?? []).map(show).join(", ");
  if (node.type !== "non_course")
    return `${node.type === "and_group" ? "all" : "any"}(${children})`;
  if (node.credits === undefined) return `${node.kind ?? "text"} "${node.text}"`;
  const from = children || (node.disciplines ?? []).join(", ");
  const levels = node.levels ?? node.disciplineLevels?.[0].levels;
  return `${node.credits} from (${from})${levels ? ` at ${levels.join("/")}` : ""}`;
}

describe("parseCarletonPrereqs reads the calendar's habits", () => {
  it.each([
    // Standing and other conditions stay.
    [
      "PAPM 1001, PSCI 2003, and second-year standing.",
      'all(PAPM 1001, PSCI 2003, standing "second-year standing")',
    ],
    [
      "third-year standing, and BUSI 1001, BUSI 1004, or BUSI 1011",
      'all(standing "third-year standing", any(BUSI 1001, BUSI 1004, BUSI 1011))',
    ],
    // Sentences.
    [
      "CIVE 2200 or permission of the department. Recommended background: ERTH 2404.",
      'all(any(CIVE 2200, permission "permission of the department"), recommended "Recommended background: ERTH 2404")',
    ],
    [
      "NURS 1004. Restricted to Bachelor of Science in Nursing students.",
      'all(NURS 1004, standing "Restricted to Bachelor of Science in Nursing students")',
    ],
    // Commas.
    ["COMP 1005, COMP 1405, or SYSC 1005", "any(COMP 1005, COMP 1405, SYSC 1005)"],
    ["COMP 1005, COMP 1405, and SYSC 1005", "all(COMP 1005, COMP 1405, SYSC 1005)"],
    [
      "one of PSCI 2601, PSCI 2602, PSCI 3107, and PSCI 3703",
      "any(PSCI 2601, PSCI 2602, PSCI 3107, PSCI 3703)",
    ],
    [
      "COMP 2401 and one of COMP 2402, COMP 2404 or SYSC 2100",
      "all(COMP 2401, any(COMP 2402, COMP 2404, SYSC 2100))",
    ],
    [
      "one of MATH 1005, MATH 2052, or MATH 2007, and one of MATH 1104, MATH 1107.",
      "all(any(MATH 1005, MATH 2052, MATH 2007), any(MATH 1104, MATH 1107))",
    ],
    ["i) MATH 1004; or ii) MATH 1007 and MATH 1107", "any(MATH 1004, all(MATH 1007, MATH 1107))"],
    [
      "PAPM 2000 (no longer offered), PSCI 2002, or PSCI 2003",
      "any(PAPM 2000, PSCI 2002, PSCI 2003)",
    ],
    // Another way around everything.
    [
      "ENGL 2000 and third-year standing; or permission of the School.",
      'any(all(ENGL 2000, standing "third-year standing"), permission "permission of the School")',
    ],
    [
      "ECON 1001 and ECON 1002 (or ECON 1000), and BUSI 1005",
      "all(any(all(ECON 1001, ECON 1002), ECON 1000), BUSI 1005)",
    ],
    // At the same time.
    [
      "BIOC 2200 (can be taken concurrently with BIOC 2300) and MATH 1007",
      "all(BIOC 2200~, MATH 1007)",
    ],
    ["ECON 1402, which may be taken concurrently with ECON 2020.", "ECON 1402~"],
    [
      "PHYS 1007; MATH 1004 or MATH 2052 (may be taken concurrently); or permission of the Department.",
      'any(all(PHYS 1007, any(MATH 1004~, MATH 2052~)), permission "permission of the Department")',
    ],
    [
      "i) MATH 1004; and ii) MATH 1104 (or MATH 1107), either previously or concurrently",
      "all(MATH 1004, any(MATH 1104~, MATH 1107~))",
    ],
    [
      "MATH 2004 or MATH 2001 and MATH 2002 (MATH 2002 may be taken concurrently)",
      "any(MATH 2004, all(MATH 2001, MATH 2002~))",
    ],
    [
      "PHYS 3701, PHYS 3606 or PHYS 3608, and PHYS 2401 or PHYS 4409. (PHYS 3606 or PHYS 3608 and PHYS 4409 may be taken concurrently).",
      "all(PHYS 3701, any(PHYS 3606~, PHYS 3608~), any(PHYS 2401, PHYS 4409~))",
    ],
    [
      "Permission of the department and completion of, or concurrent registration in, one of SYSC 4907, ELEC 4907, or ECOR 4907.",
      'all(permission "Permission of the department", any(SYSC 4907~, ELEC 4907~, ECOR 4907~))',
    ],
    [
      "PECO 5002 and completion of or concurrent registration in PECO 5503 or 5504 and permission of the Institute.",
      'all(PECO 5002, any(PECO 5503~, PECO 5504~), permission "permission of the Institute")',
    ],
    // Only with permission, so nobody can plan on it.
    [
      "either COMP 1805 or MATH 1800 (MATH 1800 may be taken concurrently, with permission of the School)",
      "any(COMP 1805, MATH 1800)",
    ],
    // Two choices, and lists that end before an "and".
    [
      "GEOG 2006 or ENST 2006 or STAT 2507 and GEOG 2013 or GEOG 2014",
      "all(any(GEOG 2006, ENST 2006, STAT 2507), any(GEOG 2013, GEOG 2014))",
    ],
    [
      "LAWS 2005 or LAWS 2501 and LAWS 2502 or LAWS 3005",
      "any(LAWS 2005, all(LAWS 2501, LAWS 2502), LAWS 3005)",
    ],
    [
      "LAWS 2908, CRCJ 3001, or CRCJ 3002 and LAWS 2301, LAWS 2302 and fourth-year Honours standing.",
      'all(any(LAWS 2908, CRCJ 3001, CRCJ 3002), LAWS 2301, LAWS 2302, standing "fourth-year Honours standing")',
    ],
    [
      "1.0 credit from LAWS 1001 and LAWS 1002, or HRSJ 1101 and HRSJ 1102, or PAPM 1001 and PSCI 2003.",
      "any(all(LAWS 1001, LAWS 1002), all(HRSJ 1101, HRSJ 1102), all(PAPM 1001, PSCI 2003))",
    ],
    // Who is let off, let in or kept out.
    [
      "PHYS 3807 and PHYS 3808 (except for Mathematics and Physics Double Honours students)",
      'all(PHYS 3807, any(PHYS 3808, standing "Mathematics and Physics Double Honours students"))',
    ],
    [
      "one of: ENGL 2901, ENGL 2903. Students who lack the prerequisite must submit a writing sample.",
      'any(ENGL 2901, ENGL 2903, standing "Students who lack the prerequisite must submit a writing sample")',
    ],
    [
      "HLTH 1001 or permission of the department - Not for Health Sciences major students.",
      'all(any(HLTH 1001, permission "permission of the department"), standing "Not for Health Sciences major students")',
    ],
    [
      "Grade 11 Functions. Restricted to B.Econ students or permission of the Department.",
      'all(highschool "Grade 11 Functions", any(standing "Restricted to B.Econ students", permission "permission of the Department"))',
    ],
    [
      "PHYS 1007 and PHYS 1008 with an overall grade of B- or better.",
      'all(PHYS 1007, PHYS 1008, standing "with an overall grade of B- or better")',
    ],
    [
      "CLCV 1002. This course is suitable for students with no previous knowledge of Greece or Rome.",
      'all(CLCV 1002, recommended "This course is suitable for students with no previous knowledge of Greece or Rome")',
    ],
    // Corrected.
    ["BIT 1400 and IMD 1005 or IRM 1005.", "all(BIT 1400, any(IMD 1005, IRM 1005))"],
    [
      "CLCV 2902 (HIST 2902), CLCV 2903(HIST 2903) or CLCV 2904 (HIST 2904), CLCV 2905 (HIST 2905) or CLCV 3201",
      "any(all(any(CLCV 2902, HIST 2902), any(CLCV 2903, HIST 2903)), all(any(CLCV 2904, HIST 2904), any(CLCV 2905, HIST 2905)), CLCV 3201)",
    ],
    [
      "ECON 3020 (or equivalent) and ECON 3210 (or equivalent), or STAT 2605 or STAT 3502",
      'all(any(ECON 3020, equivalent "equivalent"), any(ECON 3210, equivalent "equivalent", STAT 2605, STAT 3502))',
    ],
    [
      "(MATH 2108 or MATH 3101 with a grade of B or higher and MATH 1800 with a grade of B or higher and permission of the instructor)",
      'all(any(MATH 2108, MATH 3101), MATH 1800, permission "permission of the instructor")',
    ],
    // Credits.
    ["CLCV 1008 or CLCV 2300 (no longer offered)", "any(CLCV 1008, CLCV 2300)"],
    ["1.0 credit in history", "1 from (HIST)"],
    ["0.5 credit in LAWS at the 2000-level", "0.5 from (LAWS) at 2000"],
    ["0.5 credit in PHIL at the 3000-level or above", "0.5 from (PHIL) at 3000/4000"],
    ["one FREN course at the 4th year level", "0.5 from (FREN) at 4000"],
    ["0.5 credit from LAWS 2105 or LAWS 2502", "0.5 from (LAWS 2105, LAWS 2502)"],
    // One phrase each.
    [
      "third- or fourth-year standing in B.A., B.Cog.Sc. or B.Econ. with a CGPA of 9.0 or higher",
      'standing "third- or fourth-year standing in B.A., B.Cog.Sc. or B.Econ. with a CGPA of 9.0 or higher"',
    ],
    [
      "For students in Engineering: SYSC 2004. For students in Computer Science: COMP 2401.",
      'any(all(standing "For students in Engineering", SYSC 2004), all(standing "For students in Computer Science", COMP 2401))',
    ],
  ])("%s", (text, tree) => {
    expect(show(parseCarletonPrereqs(text))).toBe(tree);
  });

  it("keeps what it does not understand", () => {
    expect(show(parseCarletonPrereqs("FREN 1002, French Placement, and an open mind."))).toContain(
      "an open mind",
    );
  });
});
