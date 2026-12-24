/** Says which prerequisites are missing: "CSI 2110, MAT 1348 or MAT 1362". */

import type { PrerequisiteStatus } from "@uoplan/degree";
import { taughtIn } from "../../app/courses.ts";
import { defineText } from "../../app/text.ts";
import type { Language } from "../../app/text.ts";
import { parseCode } from "@uoplan/data";

const text = defineText({
  en: { credits: (n: number) => `${n} credits`, or: " or ", another: "another course" },
  fr: { credits: (n) => `${n} crédits`, or: " ou ", another: "un autre cours" },
});

const MAX_OPTIONS = 3;

export function missingText(language: Language, status: PrerequisiteStatus): string {
  const t = text[language];
  const { rule, of } = status;
  if (rule.type === "course") return rule.code;
  if (rule.type === "credits") return rule.text ?? t.credits(rule.credits);
  if (rule.type === "other") return "";
  if (rule.type === "all") {
    const missing = of.filter((part) => part.met === "no");
    const needed = new Set(missing.flatMap((p) => (p.rule.type === "course" ? p.rule.code : [])));
    // "CSI 2110, and CSI 2101 or CSI 2110": the first is enough for both.
    const isCovered = (part: PrerequisiteStatus) =>
      part.of.some(({ rule: option }) => option.type === "course" && needed.has(option.code));
    const parts = missing.filter((p) => !isCovered(p)).map((part) => missingText(language, part));
    return [...new Set(parts.filter(Boolean))].join(", ");
  }
  const isReaders = ({ rule: option }: PrerequisiteStatus) => {
    const course = option.type === "course" && parseCode(option.code);
    return !course || (taughtIn(course) ?? language) === language;
  };
  // The same course in the other language would only make the list longer.
  const readers = of.filter(isReaders);
  const options = [
    ...new Set((readers.length > 0 ? readers : of).map((part) => missingText(language, part))),
  ].filter(Boolean);
  return options.length > MAX_OPTIONS
    ? [...options.slice(0, MAX_OPTIONS - 1), t.another].join(t.or)
    : options.join(t.or);
}
