/** Sentences that were read wrongly once, each with what a person reads in it. */

import { describe, expect, it } from "vitest";
import { parseCoursePrerequisites } from "./prerequisites.ts";
import type { CoursePrereqNode } from "./schema.ts";

/** "all(CSI 2110, any(MAT 1341, permission))" */
function short(node: CoursePrereqNode | null | undefined): string {
  if (!node) return "nothing";
  const children = (node.children ?? []).map(short).join(", ");
  if (node.type === "and_group") return `all(${children})`;
  if (node.type === "or_group") return `any(${children})`;
  if (node.code) return node.code;
  if (!node.credits) return node.kind ?? `"${node.text}"`;
  const levels = node.disciplineLevels?.flatMap((d) => d.levels ?? []) ?? node.levels ?? [];
  const from = [...(node.disciplines ?? []), ...levels, ...(children ? [children] : [])];
  return `${node.credits} credits(${from.join(", ")})`;
}

describe("prerequisites as a person reads them", () => {
  it.each([
    [
      "MUS 2707 ou équivalent, 3 crédits de cours parmi MUS 1990, MUS 1591",
      "all(any(MUS 2707, equivalent), 3 credits(MUS 1990, MUS 1591))",
    ],
    ["3 units from CSI 2110, CSI 2120 or CSI 2132", "3 credits(CSI 2110, CSI 2120, CSI 2132)"],
    ["MUS 3919 and permission of the professor", "all(MUS 3919, permission)"],
    ["PHY 3355 (PHY 3755), PHY 3370", "all(any(PHY 3355, PHY 3755), PHY 3370)"],
    ["OAC or 4U Physics, MAT 1320", "all(highschool, MAT 1320)"],
    [
      "PHI 2170, six 1000-level PHI credits and three PHI credits at the 2000 level. (ME)",
      "all(all(PHI 2170, 6 credits(PHI, 1000)), 3 credits(PHI, 2000))",
    ],
    ["PHY 4382.Préalable : PHY 4782", "any(PHY 4382, PHY 4782)"],
    // A course's old code is not something to have taken.
    ["Previously MED 2302", "nothing"],
  ])("%s", (sentence, meaning) => {
    expect(short(parseCoursePrerequisites(sentence))).toBe(meaning);
  });
});
