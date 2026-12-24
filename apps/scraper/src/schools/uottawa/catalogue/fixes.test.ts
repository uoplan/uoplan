import { describe, expect, it } from "vitest";

import { extractPreviouslyAliases } from "./aliases.ts";
import { dedupeComponents, tidyText, tidyTitle } from "./courses.ts";
import { parseCoursePrerequisites } from "../../../catalogue/prerequisites.ts";
import { parseProgramHtml } from "./programs.ts";
import { parseElectiveRequirement } from "../../../catalogue/requirements.ts";
import type { CoursePrereqNode } from "../../../catalogue/schema.ts";

/** Compact form of a tree: "AND(A, OR(B, C), NC[18:SOC])". */
function show(node: CoursePrereqNode | undefined): string {
  if (!node) return "-";
  if (node.type === "course") return node.code!;
  if (node.type === "non_course") {
    const limits = [node.credits, node.disciplines?.join("/"), node.kind].filter(Boolean);
    return `NC[${limits.join(":")}]`;
  }
  const children = node.children!.map(show).join(", ");
  return `${node.type === "and_group" ? "AND" : "OR"}(${children})`;
}

describe("prerequisite phrasings", () => {
  it.each([
    [
      "PHY 1731 ou (PHY 1521, PHY 1522) ou (PHY 1721 ou PHY 1722)",
      "OR(PHY 1731, AND(PHY 1521, PHY 1522), PHY 1721, PHY 1722)",
    ],
    [
      "MAT 3320, (MCG 3139 or MCG 3340) for MCG students or CHG 2312 for CHG students",
      "AND(MAT 3320, OR(MCG 3139, MCG 3340, CHG 2312))",
    ],
    ["The courses (FSS 4010 or ANT 4010) are corequisite to FSS 3101", "OR(FSS 4010, ANT 4010)"],
    ["MAT 4175 (MATH 4500) or MAT 5190 (STAT 5600)", "OR(MAT 4175, MAT 5190)"],
    ["18 units in SOC", "NC[18:SOC]"],
    ["24 SOC units", "NC[24:SOC]"],
    ["18 crédits ANT/SOC", "NC[18:ANT/SOC]"],
    ["54 crédits universitaires dont 9 crédits en ANT", "AND(NC[54], NC[9:ANT])"],
    ["3 cr. de cours en ECH et 51 cr. de cours universitaires", "AND(NC[3:ECH], NC[51])"],
    [
      "ESL 1112 or ESL 1211.These units exclude those of ESL 2111, ESL 2112",
      "OR(ESL 1112, ESL 1211)",
    ],
    ["CHM 3350 plus 6 units at the CHM 3000 level or higher", "AND(CHM 3350, NC[6:CHM])"],
    ["TRA 2588. (FRA)", "TRA 2588"],
    [
      "ADM 1100 or ADM 1300, ADM 1101 or ADM 1301",
      "AND(OR(ADM 1100, ADM 1300), OR(ADM 1101, ADM 1301))",
    ],
    [
      "COMP 2402 and one of (COMP 2804 or COMP 3805 or MATH 3825)",
      "AND(COMP 2402, OR(COMP 2804, COMP 3805, MATH 3825))",
    ],
    ["LING 1001 and one of ALDS 2604 or LING 2604", "AND(LING 1001, OR(ALDS 2604, LING 2604))"],
    ["ECO 2150 (ECO 2151 recommended)", "ECO 2150"],
    ["It is recommended to have courses equivalent to CSI 3105 and STA 2391", "NC[recommended]"],
  ])("parses %j", (text, expected) => {
    expect(show(parseCoursePrerequisites(text))).toBe(expected);
  });

  it("keeps every level of an open-ended range", () => {
    const node = parseCoursePrerequisites("12 units in MAT courses at level 2000 or above");
    expect(node?.disciplineLevels).toEqual([{ discipline: "MAT", levels: [2000, 3000, 4000] }]);
  });
});

describe("program requirements", () => {
  it("does not offer excluded courses or disciplines", () => {
    expect(
      parseElectiveRequirement("3 elective course units in a discipline other than music (MUS)"),
    ).toMatchObject({ type: "non_discipline_elective", excluded_disciplines: ["MUS"] });
    const english = parseElectiveRequirement(
      "3 optional course units in English (ENG) at the 1000 or 2000 level, excluding ENG 1112 and ENG 1131",
    );
    expect(english.type).toBe("discipline_elective");
    expect(english.options).toBeUndefined();
  });

  it("puts unindented rows under a choice header and splits paired codes", () => {
    const comment = (text: string) =>
      `<tr><td colspan="2"><span class="courselistcomment">${text}</span></td><td class="hourscol"></td></tr>`;
    const course = (code: string) =>
      `<tr><td class="codecol">${code}</td><td class="titlecol">T</td><td class="hourscol">3</td></tr>`;
    const rows = [
      comment("6 optional course units from:"),
      course("EPI 6278"),
      course("BIL 5101/5501"),
      comment("Fall Term:"),
      course("DCL 5521"),
    ];
    const { requirements } = parseProgramHtml(
      `<table class="sc_courselist">${rows.join("")}</table>`,
      "https://catalogue.uottawa.ca/en/graduate/x/",
    );
    expect(requirements[0]).toMatchObject({ type: "group", credits: 6 });
    expect(requirements[0].options?.map((o) => o.code)).toEqual([
      "EPI 6278",
      "BIL 5101",
      "BIL 5501",
    ]);
    expect(requirements.at(-1)?.code).toBe("DCL 5521");
  });
});

describe("course text", () => {
  it("reads Formerly aliases", () => {
    expect(extractPreviouslyAliases("(Formerly CHM3371 and CHM3336)", "CHM 3373")).toEqual([
      "CHM 3371",
      "CHM 3336",
    ]);
  });

  it("repairs spacing without touching abbreviations or French spacing", () => {
    expect(tidyText("Ethical awareness.Part 3 of a B.Com , Ph.D. at www.uOttawa.ca..")).toBe(
      "Ethical awareness. Part 3 of a B.Com, Ph.D. at www.uOttawa.ca.",
    );
    expect(tidyText("Sujets : « droit » ; 1.5 crédits")).toBe("Sujets : « droit » ; 1.5 crédits");
    expect(tidyTitle("Stage(COOP) pour étudiant(es)")).toBe("Stage (COOP) pour étudiant(es)");
    expect(dedupeComponents("Lecture, Lecture")).toBe("Lecture");
  });
});
