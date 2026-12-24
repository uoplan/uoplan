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
