/** Sentences that were read wrongly once, each with what a person reads in it. */

import { describe, expect, it } from "vitest";
import { extractPrereqSentence, parseCoursePrerequisites } from "./prerequisites.ts";
import type { CoursePrereqNode } from "./schema.ts";

/** "all(CSI 2110, any(MAT 1341, permission))" */
function short(node: CoursePrereqNode | null | undefined): string {
  if (!node) return "nothing";
  const children = (node.children ?? []).map(short).join(", ");
  if (node.type === "and_group") return `all(${children})`;
  if (node.type === "or_group") return `any(${children})`;
  if (node.code) return node.sameTerm ? `${node.code} in the same term` : node.code;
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
    // An excluded course is not required.
    [
      "successful completion of all compulsory MHA courses with the exception of HAH 5110 and HAH 5190 or approval of the MHA Program Director",
      "any(coursework, permission)",
    ],
    [
      "avoir suivi avec succès tous les cours obligatoires du programme M.G.S.S. à l'exception du cours HAH 5510 ou l'approbation du directeur du programme M.G.S.S.",
      "any(standing, permission)",
    ],
    [
      "MAT 1330 or MAT 1327.The courses MAT 1332, MAT 1303 cannot be combined for units",
      "any(MAT 1330, MAT 1327)",
    ],
    // What follows the semicolon is another way in.
    [
      "Course reserved for students: in a B.Com. who completed at least 33 units from ADM core courses, including ADM 2381; in minors, microprograms, or in certificate programs when the course is required",
      'any(all(33 credits(ADM), ADM 2381), "in minors, microprograms or in certificate programs when the course is required")',
    ],
    [
      "Réservé aux étudiants au B.Com qui ont réussi au moins 33 crédits des cours ADM du tronc commun incluant ADM 2781; aux mineures, aux microprogrammes et aux certificats où le cours est requis",
      'any(all(33 credits(ADM), ADM 2781), "aux mineures, aux microprogrammes et aux certificats où le cours est requis")',
    ],
    [
      "ESL 2181 and (ESL2351 or ESL2361); or a language test",
      "any(all(ESL 2181, any(ESL 2351, ESL 2361)), language)",
    ],
    ["APA 2120, APA 2114 or APA 2315", "all(APA 2120, any(APA 2114, APA 2315))"],
    // Some of a list
    [
      "PHY 5161 plus, as appropriate to the topic offered, at least one of PHY 5112 , PHY 5164, PHY 5165",
      "all(PHY 5161, any(PHY 5112, PHY 5164, PHY 5165))",
    ],
    [
      "SOC 2512 et un cours parmi SOC 3506, SOC 3526, SOC 3536",
      "all(SOC 2512, any(SOC 3506, SOC 3526, SOC 3536))",
    ],
    [
      "EPI 5241, ((3 crédits parmi : EPI 6276, MAT 5375) ou (6 crédits parmi : EPI 5344, EPI 5345, EPI 5346))",
      "all(EPI 5241, any(3 credits(EPI 6276, MAT 5375), 6 credits(EPI 5344, EPI 5345, EPI 5346)))",
    ],
    [
      "SEG 3501, 2 stages parmi SEG 2901, SEG 3901, SEG 3902, or SEG 4901",
      "all(SEG 3501, 6 credits(SEG 2901, SEG 3901, SEG 3902, SEG 4901))",
    ],
    [
      "SEG 2105 plus two third year SEG or CSI courses",
      "all(SEG 2105, 6 credits(SEG, CSI, 3000, 3000))",
    ],
    [
      "SEG 2505 plus deux cours de troisième année en SEG ou CSI",
      "all(SEG 2505, 6 credits(SEG, CSI, 3000, 3000))",
    ],
    [
      "Advanced Functions and Introductory Calculus 4U or Calculus and Vectors 4U or MAT 1319 or MAT 1339 and two of the 4U Science or Mathematics courses",
      "all(any(highschool, highschool, MAT 1319, MAT 1339), highschool)",
    ],
    // An "or" inside a phrase
    [
      "Au moins un cours dans le domaine de la propriété intellectuelle ou du droit de l'Internet",
      '"Au moins un cours dans le domaine de la propriété intellectuelle ou du droit de l\'Internet"',
    ],
    [
      "An intermediate level course on Ordinary Differential Equations such as MAT 3130 Dynamical Systems or equivalent, or the permission of the School or Department",
      "any(MAT 3130, equivalent, permission)",
    ],
    [
      "All ADM core courses at the 1000, 2000 and 3000 levels (one exception is tolerated in special circumstances)",
      "coursework",
    ],
    [
      "18 university course units in nursing (NSG) at the 3000 level or 4000 level",
      "18 credits(NSG, 3000, 4000)",
    ],
    // Nothing is lost.
    [
      "ADM 3357 and completion of three terms of fund analysis and management",
      'all(ADM 3357, "completion of three terms of fund analysis and management")',
    ],
    ["connaissance passive de l’anglais, HSS 59011", "all(HSS 59011, language)"],
    [
      "TSO 7501, TSO 7502, TSO 7590 et un cours au choix",
      "all(all(TSO 7501, TSO 7502, TSO 7590), 3 credits())",
    ],
    [
      "MAT 2371 (additional prerequisites may be imposed depending on the topic)",
      "all(MAT 2371, topic)",
    ],
    [
      "TRA 2311 for students not registered in one of the STI's programs",
      "any(TRA 2311, standing)",
    ],
    [
      "(HIS 2100, 3 course units in history (HIS) at the 2000 level, 9 course units in history (HIS)) or (PHI 2197, HIS 2197)",
      "any(all(HIS 2100, 3 credits(HIS, 2000), 9 credits(HIS)), all(PHI 2197, HIS 2197))",
    ],
    ["9 units of lecture courses in BCH", "9 credits(BCH)"],
    ["Student must have completed 12 units at 3000 level within the field", "12 credits(3000)"],
    [
      "MAT 2371 and 12 university course units in mathematics (MAT) or statistics (STA) at the 3000 level or above (or permission of the instructor)",
      "any(all(MAT 2371, 12 credits(MAT, STA, 3000, 4000, 3000, 4000)), permission)",
    ],
    // Said once
    ["18 university course units., Prerequisite: 18 university course units", "18 credits()"],
    ["No knowledge of Italian is required", "nothing"],
    // Corequisites
    [
      "STA 2391 or ELG 3126 are corequisite to CEG 3185",
      "any(STA 2391 in the same term, ELG 3126 in the same term)",
    ],
    ["PHY 3725 ou concomitant: PHY 3755", "any(PHY 3725, PHY 3755 in the same term)"],
    [
      "NSG 3526, NSG 3536 Concomitant: NSG 4530",
      "all(NSG 3526, NSG 3536, NSG 4530 in the same term)",
    ],
    [
      "(MAT 1325 or MAT 1322), (MAT 1341 or CEGEP linear algebra with MAT 1341 as corequisite)",
      "all(any(MAT 1325, MAT 1322), any(MAT 1341, all(coursework, MAT 1341 in the same term)))",
    ],
    // A course's old code is not something to have taken.
    ["Previously MED 2302", "nothing"],
  ])("%s", (sentence, meaning) => {
    expect(short(parseCoursePrerequisites(sentence))).toBe(meaning);
  });
});

it("keeps the words of the catalogue", () => {
  const text = (sentence: string) => parseCoursePrerequisites(sentence)?.text;
  for (const sentence of [
    "12 crédits de cours en mathématiques (MAT) de niveau 3000 ou supérieur",
    "18 crédits de cours universitaires de niveau 1000 et 2000",
    "12 course units in CSI or SDS at the 3000 or 4000 level",
  ]) {
    expect(text(sentence)).toBe(sentence);
  }
});

it("does not end a sentence at B. Com", () => {
  const sentence = "Ce cours est réservé aux étudiants inscrits : au B. Com qui ont 33 crédits";
  expect(extractPrereqSentence(`Préalable : ${sentence}. Autre phrase.`)).toBe(sentence);
});
