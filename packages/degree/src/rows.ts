/** Mends what printing or scraping broke in a program's rows, before they are read. */

import type { ProgramRule } from "@uoplan/data/schema";

export function mendProgram(rules: ProgramRule[]): ProgramRule[] {
  const flat = (all: ProgramRule[]): ProgramRule[] =>
    all.flatMap((rule) => [rule, ...flat(rule.options ?? [])]);
  // "3 units must be taken in each of the following three lists"
  const hasLists = flat(rules).some((rule) => /\bfollowing .*\blists\b/i.test(rule.title ?? ""));
  return mendRows(hasLists ? rules.flatMap(asList) : rules);
}

/** A heading with only courses to choose from under it, in words: it is not a requirement. */
function asList(rule: ProgramRule): ProgramRule[] {
  const [courses, others] = [true, false].map((is) => rule.options?.filter((o) => !!o.code === is));
  const isList =
    isSection(rule) && courses!.length > 2 && courses!.every((course) => course.indented);
  if (!isList) return [rule];
  const title = `${rule.title} ${courses!.map((course) => course.code).join(", ")}`;
  return [{ type: "elective", title }, ...others!];
}

function mendRows(rules: ProgramRule[]): ProgramRule[] {
  return joinOptions(rules.filter((rule) => !isTotal(rule)))
    .flatMap(cutTail)
    .map(mendSection);
}

const isSection = (rule?: ProgramRule) => rule?.type === "and";
/** "Total:42 Units" at the foot of a table. */
const isTotal = (rule: ProgramRule) => isSection(rule) && /^total\b/i.test(rule.title ?? "");

/** The number of a footnote stuck to a heading, but not "Year 1" or "Université Lyon 2". */
const FOOTNOTE =
  /(?<!\b(?:years?|option|lyon|list|group|part|stage|phase|level))(?<=[\p{L}):\d]) ?:? \d(?: ?[,&] ?\d)*$/iu;

function mendSection(rule: ProgramRule): ProgramRule {
  if (!rule.options) return rule;
  if (!isSection(rule)) return { ...rule, options: mendRows(rule.options) };
  const [first] = rule.options;
  // "Normal Pattern" stands above the headings of one of two ways.
  const isNamed = !rule.title && isSection(first) && !first.options?.length;
  const title = (isNamed ? first : rule).title?.replace(FOOTNOTE, "") ?? "";
  const options = takeBelow(rule.options.slice(isNamed ? 1 : 0).flatMap(unnest));
  return { ...rule, title, options: mendRows(options) };
}

/** Each indented heading was put inside the one before it. */
function unnest(rule: ProgramRule): ProgramRule[] {
  if (!isSection(rule) || !rule.options?.some(isSection)) return [rule];
  const own = rule.options.filter((option) => !isSection(option));
  return [{ ...rule, options: own }, ...rule.options.filter(isSection).flatMap(unnest)];
}

/** "6 units to be selected among the themes below:", and then a heading for each theme. */
function takeBelow(rules: ProgramRule[]): ProgramRule[] {
  const at = rules.findIndex(
    (rule, i) =>
      rule.credits &&
      /\bbelow\b|\bfollowing\b/i.test(rule.title ?? "") &&
      rules.length > i + 2 &&
      rules.slice(i + 1).every(isSection),
  );
  if (at < 0) return rules;
  return [...rules.slice(0, at), { ...rules[at], options: rules.slice(at + 1) }];
}

/** What a row is worth, as far as the row itself says. */
function worth(rule: ProgramRule): number {
  const stated = /^\d+(?:\.\d+)?(?= )/.exec(rule.title ?? "");
  return rule.credits ?? Number(stated?.[0] ?? (rule.code ? 3 : 0));
}

const total = (rules: ProgramRule[]) => rules.reduce((all, rule) => all + worth(rule), 0);
const isUntitled = (rule?: ProgramRule) =>
  rule?.type === "options_group" && rule.title === "Options";

/** The rows after the last option were put in it, though only its own are indented. */
function cutTail(rule: ProgramRule): ProgramRule[] {
  const last = rule.type === "options_group" ? rule.options?.at(-1) : undefined;
  const end = last?.options?.findIndex((row) => !row.indented) ?? -1;
  const own = last?.options?.slice(0, end) ?? [];
  if (!last || end <= 0 || total(own) < (rule.credits ?? Number.POSITIVE_INFINITY)) return [rule];
  const options = [...rule.options!.slice(0, -1), { ...last, options: own }];
  return [{ ...rule, options }, ...last.options!.slice(end)];
}

/**
 * "One option from the following (12 units)" was cut wherever a row was not
 * indented: its options are in groups of their own, and what an option asks is
 * after its group.
 */
function joinOptions(rules: ProgramRule[]): ProgramRule[] {
  const joined: ProgramRule[] = [];
  for (let i = 0; i < rules.length; i++) {
    let rule = rules[i];
    if (rule.credits && rule.title?.endsWith(":") && !rule.options && isUntitled(rules[i + 1])) {
      rule = { ...rules[++i], title: rule.title, credits: rule.credits };
    }
    const lastOption = rule.type === "options_group" ? rule.options?.at(-1) : undefined;
    if (!lastOption || lastOption.options?.length) {
      joined.push(rule);
      continue;
    }
    const options = [...rule.options!];
    for (;;) {
      const last = options.pop()!;
      const rows = [...(last.options ?? [])];
      const isShort = () => total(rows) < (rule.credits ?? 0);
      while (rules[i + 1] && !isUntitled(rules[i + 1]) && isShort()) rows.push(rules[++i]);
      options.push({ ...last, options: rows });
      if (!isUntitled(rules[i + 1])) break;
      options.push(...(rules[++i].options ?? []));
    }
    joined.push({ ...rule, options });
  }
  return joined;
}
