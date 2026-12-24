/** The weeks of the term. A dot marks one that differs from the usual week. */

import { allMeetings, classSlots, dateOf, termWeeks } from "@uoplan/planner";
import type { Plan, WeekFacts } from "@uoplan/planner";
import type { Term } from "@uoplan/data/schema";
import { useEffect, useMemo, useRef } from "react";
import { classType } from "../../app/classTypes.ts";
import { date, dayName, nameIn } from "../../app/format.ts";
import { listOf } from "../../app/patterns.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import type { Language } from "../../app/text.ts";
import css from "./Weeks.module.css";

const text = defineText({
  en: {
    weeks: "Weeks of the term",
    week: (day: string) => `Week of ${day}`,
    usual: "Back to usual week",
    same: "Same as usual",
    no: (what: string) => `No ${what}`,
    extra: (what: string) => `Extra: ${what}`,
    follows: (day: string, other: string) => `${day} follows ${other}’s timetable`,
  },
  fr: {
    weeks: "Semaines de la session",
    week: (day) => `Semaine du ${day}`,
    usual: "Revenir à la semaine habituelle",
    same: "Comme d’habitude",
    no: (what) => `Pas de ${what}`,
    extra: (what) => `En plus : ${what}`,
    follows: (day, other) => `${day} suit l’horaire du ${other.toLowerCase()}`,
  },
});

interface Props {
  term: Term;
  plan: Plan;
  week: number | null;
  onChoose: (week: number | null) => void;
}

export interface WeekInfo {
  facts: WeekFacts;
  /** What is different, or "" for a usual week. */
  note: string;
}

/** Every week of the term with what is special about it. */
function describeWeeks(term: Term, plan: Plan, language: Language): WeekInfo[] {
  const t = text[language];
  const { timetable, snapshots } = plan;
  return termWeeks(term, allMeetings(timetable, snapshots)).map((facts) => {
    const slots = classSlots(term, timetable, snapshots, facts);
    const name = (s: (typeof slots)[number]) =>
      `${s.course} ${classType(language, s.type).toLowerCase()}`;
    const unique = (list: typeof slots) => listOf(language, [...new Set(list.map(name))]);
    const breaks = [...new Set(facts.breaks.map((b) => nameIn(language, b)))];
    const moved = facts.makeups.map((m) => {
      const day = new Date(`${m.heldOn}T00:00:00Z`).getUTCDay() - 1;
      return t.follows(dayName(language, day), dayName(language, m.day));
    });
    const missing = slots.filter((s) => !s.held);
    const extra = slots.filter((s) => s.held && s.pattern.kind === "dates");
    const affected = missing.length > 0 || extra.length > 0;
    const parts = [
      ...breaks,
      ...moved,
      // During a break or on a make-up day it is plain why classes are missing.
      ...(missing.length > 0 && breaks.length + moved.length === 0 ? [t.no(unique(missing))] : []),
      ...(extra.length > 0 ? [t.extra(unique(extra))] : []),
    ];
    return { facts, note: affected || moved.length > 0 ? parts.join(". ") : "" };
  });
}

export function Weeks({ term, plan, week, onChoose }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const weeks = useMemo(() => describeWeeks(term, plan, language), [term, plan, language]);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [week]);
  const chosen = weeks.find((w) => w.facts.week === week);
  const month = (iso: string) => date(language, iso, { month: "short" });
  return (
    <div className={css.weeks}>
      <div ref={strip} role="group" aria-label={t.weeks} className={css.strip}>
        {weeks.map(({ facts, note }, i) => {
          const { monday } = facts;
          const name = [t.week(date(language, monday)), note].filter(Boolean).join(". ");
          const isNewMonth = i === 0 || month(monday) !== month(weeks[i - 1].facts.monday);
          const off = facts.breaks.some(
            (b) => b.from <= dateOf(term, facts.week, 1) && b.to >= dateOf(term, facts.week, 4),
          );
          return (
            <button
              key={facts.week}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={facts.week === week}
              className={off ? css.off : undefined}
              onClick={() => onChoose(facts.week === week ? null : facts.week)}
            >
              {isNewMonth && <small>{month(monday)}</small>}
              {Number(monday.slice(8))}
              <i data-differs={note !== "" || undefined} />
            </button>
          );
        })}
      </div>
      {chosen && (
        <div role="status" className={css.note}>
          <span>{chosen.note || t.same}</span>
          <button type="button" onClick={() => onChoose(null)}>
            {t.usual}
          </button>
        </div>
      )}
    </div>
  );
}
