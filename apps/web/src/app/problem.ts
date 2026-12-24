/** Why there is no timetable, and what would help, in words. The phone app uses it too. */

import { useState } from "react";
import type { Term, TermId } from "@uoplan/data/schema";
import type { Conflict, Preferences, Problem, Rule } from "@uoplan/planner";
import { dayName, termName, time } from "./format.ts";
import { listOf } from "./patterns.ts";
import type { Language } from "./text.ts";

const TEXT = {
  en: {
    away: (courses: string, term: string) => `${courses}: no classes in ${term}`,
    // Each on its own.
    earliest: (codes: string, many: boolean, at: string) =>
      `${codes} always ${many ? "have" : "has"} a class before ${at}`,
    latest: (codes: string, many: boolean, at: string) =>
      `${codes} always ${many ? "have" : "has"} a class after ${at}`,
    daysOff: (codes: string, many: boolean, days: string) =>
      `${codes} always ${many ? "have" : "has"} a class on ${days}`,
    blocked: (codes: string, many: boolean) =>
      `${codes} always ${many ? "overlap" : "overlaps"} a time you blocked`,
    campus: (codes: string) => `${codes} cannot be taken fully on campus`,
    online: (codes: string) => `${codes} cannot be taken fully online`,
    includeFull: (codes: string, many: boolean) => `${codes} ${many ? "are" : "is"} full`,
    pins: (codes: string, many: boolean) =>
      many
        ? `The sections you chose for ${codes} do not fit`
        : `The section you chose for ${codes} does not fit`,
    several: (codes: string) => `No section of ${codes} fits your preferences`,
    never: (codes: string, many: boolean) =>
      `${codes} ${many ? "have" : "has"} no section you can take`,
    // More of them.
    overlap: (courses: string) => `${courses} always overlap`,
    overlapAt: (courses: string, when: string) => `${courses} always overlap, ${when}`,
    overlapFull: (courses: string) => `${courses} overlap in every section that is not full`,
    overlapRules: (courses: string) => `${courses} always overlap with your preferences`,
    overlapPins: (courses: string) => `${courses} overlap in the sections you chose`,
    group: (courses: string) => `${courses} do not all fit together`,
    groupFull: (courses: string) => `${courses} do not all fit in sections that are not full`,
    groupRules: (courses: string) => `${courses} do not all fit with your preferences`,
    unclear: "These courses do not fit together",
    any: "Any one of these makes it work",
    fewest: (n: number) =>
      n === 1 ? "Removing one course is enough" : `At least ${n} courses have to go`,
    allow: {
      earliest: (at: string) => `Allow classes before ${at}`,
      latest: (at: string) => `Allow classes after ${at}`,
      daysOff: (days: string) => `Allow classes on ${days}`,
      blocked: "Clear blocked time",
      place: "Allow classes on campus and online",
      includeFull: "Include full sections",
      pins: "Choose sections again",
    },
    remove: (courses: string) => `Remove ${courses}`,
  },
  fr: {
    away: (courses: string, term: string) => `${courses} : aucun cours à la session ${term}`,
    earliest: (codes: string, many: boolean, at: string) =>
      `${codes} ${many ? "ont" : "a"} toujours une séance avant ${at}`,
    latest: (codes: string, many: boolean, at: string) =>
      `${codes} ${many ? "ont" : "a"} toujours une séance après ${at}`,
    daysOff: (codes: string, many: boolean, days: string) =>
      `${codes} ${many ? "ont" : "a"} toujours une séance le ${days}`,
    blocked: (codes: string, many: boolean) =>
      `${codes} ${many ? "chevauchent" : "chevauche"} toujours une plage bloquée`,
    campus: (codes: string, many: boolean) =>
      `${codes} ne ${many ? "peuvent" : "peut"} pas se suivre entièrement sur le campus`,
    online: (codes: string, many: boolean) =>
      `${codes} ne ${many ? "peuvent" : "peut"} pas se suivre entièrement en ligne`,
    includeFull: (codes: string, many: boolean) =>
      `${codes} ${many ? "sont complets" : "est complet"}`,
    pins: (codes: string, many: boolean) =>
      many
        ? `Les sections choisies pour ${codes} n’entrent pas dans l’horaire`
        : `La section choisie pour ${codes} n’entre pas dans l’horaire`,
    several: (codes: string) => `Aucune section de ${codes} ne respecte vos préférences`,
    never: (codes: string, many: boolean) =>
      `${codes} ${many ? "n’ont" : "n’a"} aucune section que vous pouvez suivre`,
    overlap: (courses: string) => `${courses} se chevauchent toujours`,
    overlapAt: (courses: string, when: string) => `${courses} se chevauchent toujours, ${when}`,
    overlapFull: (courses: string) =>
      `${courses} se chevauchent dans toutes les sections non complètes`,
    overlapRules: (courses: string) => `${courses} se chevauchent toujours avec vos préférences`,
    overlapPins: (courses: string) => `${courses} se chevauchent dans les sections choisies`,
    group: (courses: string) => `${courses} ne vont pas tous ensemble`,
    groupFull: (courses: string) =>
      `${courses} ne vont pas tous ensemble dans les sections non complètes`,
    groupRules: (courses: string) => `${courses} ne vont pas tous ensemble avec vos préférences`,
    unclear: "Ces cours ne vont pas ensemble",
    any: "Un seul de ces choix suffit",
    fewest: (n: number) =>
      n === 1 ? "Il suffit de retirer un cours" : `Il faut retirer au moins ${n} cours`,
    allow: {
      earliest: (at: string) => `Accepter des cours avant ${at}`,
      latest: (at: string) => `Accepter des cours après ${at}`,
      daysOff: (days: string) => `Accepter des cours le ${days}`,
      blocked: "Effacer les plages bloquées",
      place: "Accepter le campus et l’en ligne",
      includeFull: "Inclure les sections complètes",
      pins: "Choisir d’autres sections",
    },
    remove: (courses: string) => `Retirer ${courses}`,
  },
};

/** What a button does about it. */
export interface Fix {
  title: string;
  rules?: Rule[];
  courses?: string[];
}

/** More than this is not read, and hides the week. */
const FEW = 3;

export function explainProblem(
  language: Language,
  { missing, conflicts, drop, remove }: Problem,
  preferences: Preferences,
  term: (Pick<Term, "season" | "year"> & { id: TermId }) | undefined,
): { reasons: string[]; fixes: Fix[]; label: string | null } {
  const t = TEXT[language];
  const list = (items: string[]) => listOf(language, items);
  // The two halves of a course code stay on one line.
  const names = (codes: string[]) => list(codes.map((code) => code.replace(" ", "\u00A0")));
  const { earliest = 0, latest = 0, daysOff, place = "campus" } = preferences;
  const days = (type: "and" | "or") =>
    listOf(
      language,
      daysOff.map((day) => dayName(language, day)),
      type,
    );

  /** Of courses that each have the same trouble. */
  const alone = (codes: string[], rules: Rule[]): string => {
    const who = names(codes);
    const many = codes.length > 1;
    if (rules.length === 0) return t.never(who, many);
    if (rules.length > 1) return t.several(who);
    const [rule] = rules;
    switch (rule) {
      case "earliest":
        return t.earliest(who, many, time(earliest));
      case "latest":
        return t.latest(who, many, time(latest));
      case "daysOff":
        return t.daysOff(who, many, days("or"));
      case "place":
        return t[place](who, many);
      default:
        return t[rule](who, many);
    }
  };

  const together = ({ courses, rules, at }: Conflict): string => {
    const who = names(courses);
    const only = rules.length === 1 && rules[0];
    if (courses.length > 2) {
      if (rules.length === 0) return t.group(who);
      return only === "includeFull" ? t.groupFull(who) : t.groupRules(who);
    }
    if (only === "includeFull") return t.overlapFull(who);
    if (only === "pins") return t.overlapPins(who);
    if (rules.length > 0) return t.overlapRules(who);
    if (!at) return t.overlap(who);
    const when = `${dayName(language, at.day)} ${time(at.start)}–${time(at.end)}`;
    return t.overlapAt(who, when);
  };

  const allow = (rule: Rule): string => {
    switch (rule) {
      case "earliest":
        return t.allow.earliest(time(earliest));
      case "latest":
        return t.allow.latest(time(latest));
      case "daysOff":
        return t.allow.daysOff(days("and"));
      default:
        return t.allow[rule];
    }
  };
  const lower = (words: string) => words[0].toLowerCase() + words.slice(1);

  const single = new Map<string, { codes: string[]; rules: Rule[] }>();
  for (const { courses, rules } of conflicts.filter((c) => c.courses.length === 1)) {
    const same = single.get(rules.join());
    if (same) same.codes.push(...courses);
    else single.set(rules.join(), { codes: [...courses], rules });
  }
  const reasons = [
    ...[...single.values()].map(({ codes, rules }) => alone(codes, rules)),
    ...conflicts.filter(({ courses }) => courses.length > 1).map(together),
  ].slice(0, FEW);
  if (missing.length > 0) {
    reasons.unshift(t.away(names(missing), term ? termName(language, term) : ""));
  }
  if (reasons.length === 0) reasons.push(t.unclear);

  // Without the missing courses gone, no preference is enough.
  const dropped = missing.length > 0 ? [] : drop.slice(0, FEW);
  const fixes = [
    ...dropped.map((rules) => ({
      title: list(rules.map(allow).map((words, i) => (i === 0 ? words : lower(words)))),
      rules,
    })),
    ...remove.slice(0, FEW).map((courses) => ({ title: t.remove(names(courses)), courses })),
  ];
  let label = null;
  if (fixes.length > 1) label = dropped.length > 0 ? t.any : t.fewest(remove[0].length);
  return { reasons, fixes, label };
}

/** With the preferences the problem came up with: they may be changing to solve it. */
export function useExplained(...now: Parameters<typeof explainProblem>) {
  const [language, problem, preferences, term] = now;
  const [first, setFirst] = useState({ problem, preferences });
  if (first.problem !== problem) setFirst({ problem, preferences });
  return explainProblem(language, first.problem, first.preferences, term);
}
