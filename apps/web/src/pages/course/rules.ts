import type { Requires } from "@uoplan/data/schema";
import type { PrerequisiteStatus } from "@uoplan/degree";

function textsIn(rule: Requires): string[] {
  if ("of" in rule) return rule.of.flatMap(textsIn);
  return "text" in rule && rule.text ? [rule.text] : [];
}

const hasGroups = (rule: Requires): boolean => "of" in rule && rule.of.some((part) => "of" in part);

/**
 * Whether a rule says as much as the catalogue's own wording. Not when that has
 * something more, like a minimum grade, or when it may have been misread.
 */
export function saysAll(rule: Requires, wording: string): boolean {
  if (hasGroups(rule)) return false;
  const rest = textsIn(rule)
    .reduce((left, text) => left.replace(text, " "), wording)
    .replaceAll(/\b[A-Z]{3,4} ?\d{4,5}[A-Z]?\b/g, " ")
    .replaceAll(/\b(and|or|et|ou|an?|une?)\b/gi, " ");
  return !/[\p{L}\d]/u.test(rest);
}

/** Whether the student passed any of the courses in a rule. */
export const hasPassed = ({ rule, met, of }: PrerequisiteStatus): boolean =>
  (rule.type === "course" && met === "yes") || of.some(hasPassed);
