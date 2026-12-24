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

/** A tree in one line: "all(COMP 2401, any(COMP 2402, "third-year standing"))". */
function show(node: ReturnType<typeof parseCarletonPrereqs>): string {
  if (!node) return "nothing";
  if (node.type === "course") return node.code!;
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
      "all(BIOC 2200, MATH 1007)",
    ],
    ["ECON 1402, which may be taken concurrently with ECON 2020.", "ECON 1402"],
    // Credits.
    ["CLCV 1008 or CLCV 2300 (no longer offered)", "any(CLCV 1008, CLCV 2300)"],
    ["1.0 credit in history", "1 from (HIST)"],
    ["0.5 credit in LAWS at the 2000-level", "0.5 from (LAWS) at 2000"],
    ["0.5 credit in PHIL at the 3000-level or above", "0.5 from (PHIL) at 3000/4000"],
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
