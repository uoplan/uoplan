/** Mends what printing or scraping broke in a program's rows, before they are read. */

import type { ProgramRule } from "@uoplan/data/schema";

export function mendProgram(rules: ProgramRule[]): ProgramRule[] {
  const flat = (all: ProgramRule[]): ProgramRule[] =>
    all.flatMap((rule) => [rule, ...flat(rule.options ?? [])]);
  // "3 units must be taken in each of the following three lists"
  const hasLists = flat(rules).some((rule) => /\bfollowing .*\blists\b/i.test(rule.title ?? ""));
  return mendRows(hasLists ? rules.flatMap(asList) : rules.flatMap(cutAtHeading));
}

/** "Compulsory courses" printed as a row, not as a heading, starts a section all the same. */
function cutAtHeading(rule: ProgramRule): ProgramRule[] {
  const rows = rule.options ?? [];
  const at = isSection(rule)
    ? rows.findIndex((row) => !row.code && HEADING.test(row.title ?? ""))
    : -1;
  if (at < 0 || rows[at].options?.length) return [rule];
  const rest: ProgramRule = { type: "and", title: rows[at].title, options: rows.slice(at + 1) };
  return [{ ...rule, options: rows.slice(0, at) }, ...cutAtHeading(rest)];
}

const HEADING = /^compulsory courses:?$/i;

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
  return joinOptions(joinWays(rules).filter((rule) => !isTotal(rule)))
    .flatMap(cutTail)
    .flatMap(cutGroup)
    .map(mendSection);
}

const isSection = (rule?: ProgramRule) => rule?.type === "and";
/** "Total:42 Units" at the foot of a table. */
const isTotal = (rule: ProgramRule) => isSection(rule) && /^total\b/i.test(rule.title ?? "");

/** An "or" with all the rows after it as the alternative, which is too many. */
export function lift(rule: ProgramRule): ProgramRule[] {
  const { options = [] } = rule;
  const last = options.at(-1);
  if (rule.type !== "or_group" || last?.title !== "Alternative") return [rule];
  const or: ProgramRule = { type: "section", title: "or" };
  return [...options.slice(0, -1), or, ...(last.options ?? [])].flatMap(lift);
}

/**
 * "9 units in ADM", "30 elective units", "or", "9 units in ADM", "a minor (30 units)", "Total: 39
 * units": the ways that are as long as the total, where the "or" is between all of their rows.
 */
function joinWays(rules: ProgramRule[]): ProgramRule[] {
  const at = rules.findIndex(isTotal);
  const credits = Number(/\d+/.exec(rules[at]?.title ?? "")?.[0]);
  const last = at > 0 ? lift(rules[at - 1]) : [];
  if (!credits || last.length < 2) return rules;
  const rows = [...rules.slice(0, at - 1), ...last];
  const ways: ProgramRule[][] = [[]];
  while (
    rows.length > 0 &&
    !(ways.length > 1 && total(ways[0]) >= credits && !isOr(rows.at(-1)!))
  ) {
    const row = rows.pop()!;
    if (isOr(row)) ways.unshift([]);
    else ways[0].unshift(row);
  }
  if (ways.some((way) => total(way) !== credits)) return rules;
  const options = ways.map((way): ProgramRule => ({ type: "and", options: way }));
  return [...rows, { type: "options_group", credits, options }, ...rules.slice(at)];
}

const isOr = (rule: ProgramRule) => rule.type === "section" && rule.title === "or";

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
  const options = takeBelow(takeOptions(rule.options.slice(isNamed ? 1 : 0)).flatMap(unnest));
  return { ...rule, title, options: mendRows(options) };
}

/** Each indented heading was put inside the one before it. */
function unnest(rule: ProgramRule): ProgramRule[] {
  if (!isSection(rule) || !rule.options?.some(isSection)) return [rule];
  const own = rule.options.filter((option) => !isSection(option));
  return [{ ...rule, options: own }, ...rule.options.filter(isSection).flatMap(unnest)];
}

/** "6 units from one of the following options:", with "Option 1" and "Option 2" as plain rows. */
function takeOptions(rules: ProgramRule[]): ProgramRule[] {
  const isOption = (rule?: ProgramRule) =>
    !!rule && !rule.code && !rule.options?.length && /^option \d/i.test(rule.title ?? "");
  const at = rules.findIndex(
    (rule, i) => /\bone\b.*\bfollowing options\b/i.test(rule.title ?? "") && isOption(rules[i + 1]),
  );
  if (at < 0) return rules;
  const options: ProgramRule[] = [];
  let end = at + 1;
  for (; isOption(rules[end]) || rules[end]?.code; end++) {
    if (rules[end].code) options.at(-1)!.options!.push(rules[end]);
    else options.push({ type: "and", title: rules[end].title, options: [] });
  }
  const { title, credits } = rules[at];
  return [
    ...rules.slice(0, at),
    { type: "options_group", title, credits, options },
    ...rules.slice(end),
  ];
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

/** "6 units in science" was put among the courses of the "3 units from:" before it. */
function cutGroup(rule: ProgramRule): ProgramRule[] {
  const asked = worth(rule);
  if (rule.type !== "group" || !asked) return [rule];
  const rows = rule.options ?? [];
  const isNext = (row: ProgramRule, i: number) => {
    if (row.code || i < 2 || !/^\d\S* .*\bunits\b/i.test(row.title ?? "")) return false;
    // One course is asked for, which 1.5 units are not.
    const isOther = worth(row) > asked || (asked <= 3 && worth(row) < asked);
    return isOther || /\bfrom:$/i.test(row.title ?? "");
  };
  const at = rows.findIndex(isNext);
  return at < 0 ? [rule] : [{ ...rule, options: rows.slice(0, at) }, ...rows.slice(at)];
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
