/** What is special about each week of the term. */

import { classType } from "@site/app/classTypes";
import { dayName, nameIn } from "@site/app/format";
import { listOf } from "@site/app/patterns";
import type { Term } from "@uoplan/data/schema";
import { allMeetings, classSlots, dateOf, termWeeks } from "@uoplan/planner";
import type { Plan, WeekFacts } from "@uoplan/planner";
import { defineText } from "../../state/text";
import type { Language } from "../../state/text";

const text = defineText({
  en: {
    no: (what: string) => `No ${what}`,
    extra: (what: string) => `Extra: ${what}`,
    follows: (day: string, other: string) => `${day} follows ${other}’s timetable`,
  },
  fr: {
    no: (what) => `Pas de ${what}`,
    extra: (what) => `En plus : ${what}`,
    follows: (day, other) => `${day} suit l’horaire du ${other.toLowerCase()}`,
  },
});

export interface WeekNote {
  facts: WeekFacts;
  /** What is different, or "" for a usual week. */
  note: string;
  /** Tuesday to Thursday are without classes. */
  off: boolean;
}

export function weekNotes(term: Term, plan: Plan, language: Language): WeekNote[] {
  const t = text[language];
  const { timetable, snapshots } = plan;
  return termWeeks(term, allMeetings(timetable, snapshots)).map((facts) => {
    const slots = classSlots(term, timetable, snapshots, facts);
    const named = (list: typeof slots) =>
      listOf(language, [
        ...new Set(list.map((s) => `${s.course} ${classType(language, s.type).toLowerCase()}`)),
      ]);
    const breaks = [...new Set(facts.breaks.map((b) => nameIn(language, b)))];
    const moved = facts.makeups.map((m) => {
      const day = new Date(`${m.heldOn}T00:00:00Z`).getUTCDay() - 1;
      return t.follows(dayName(language, day), dayName(language, m.day));
    });
    const missing = slots.filter((s) => !s.held);
    const extra = slots.filter((s) => s.held && s.pattern.kind === "dates");
    const isUsual = missing.length + extra.length + moved.length === 0;
    const parts = [
      ...breaks,
      ...moved,
      // During a break or on a make-up day it is plain why classes are missing.
      ...(missing.length > 0 && breaks.length + moved.length === 0 ? [t.no(named(missing))] : []),
      ...(extra.length > 0 ? [t.extra(named(extra))] : []),
    ];
    const off = facts.breaks.some(
      (b) => b.from <= dateOf(term, facts.week, 1) && b.to >= dateOf(term, facts.week, 4),
    );
    return { facts, note: isUsual ? "" : parts.join(". "), off };
  });
}
