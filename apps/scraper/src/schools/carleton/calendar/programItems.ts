/** Rows that take their courses from other rows: "0.5 credit from Items 2-4 not already used". */

import type { ProgramRequirement } from "../../../catalogue/schema.ts";
import { ITEM } from "./programRows.ts";

type Rule = ProgramRequirement;

/** Not "Items 2 and 3 above must be…", which only says something about them. */
const FROM_ITEMS =
  /\b(?:([A-Z]{3,4}) )?(?:from|list in|not used to fulfill) (?:the list in )?[Ii]tems? (\d+)(?:-(\d+))?\b/;

/** Puts the courses of the items that a row names under it. */
export function fillItems(rules: Rule[]): Rule[] {
  const items = new Map<number, Rule>();
  for (const rule of rules) {
    const number = ITEM.exec(rule.title ?? "")?.[1];
    if (number) items.set(Number(number), rule);
  }
  const fill = (rule: Rule): Rule => {
    const options = rule.options?.map(fill);
    const filled: Rule = options ? { ...rule, options } : rule;
    const named = !rule.code && FROM_ITEMS.exec(rule.title ?? "");
    if (!named || /^note\b/i.test(rule.title!)) return filled;
    const [, subject, first, last = first] = named;
    const known = new Set(coursesIn(options ?? []).map(({ code }) => code));
    const courses: Rule[] = [];
    for (let number = Number(first); number <= Number(last); number++) {
      for (const course of coursesIn(items.get(number)?.options ?? [])) {
        const isOther = subject && !course.code!.startsWith(`${subject} `);
        if (!isOther && !known.has(course.code)) courses.push({ ...course, indented: true });
      }
    }
    if (courses.length === 0) return filled;
    return { ...rule, type: "group", options: [...(options ?? []), ...courses] };
  };
  return rules.map(fill);
}

const coursesIn = (rules: Rule[]): Rule[] =>
  rules.flatMap((rule) => (rule.code ? [rule] : coursesIn(rule.options ?? [])));
