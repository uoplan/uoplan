/** A chosen course: its sections, and what can be done with it. */

import { patternOf, swapTo } from "@uoplan/planner";
import type { Swap } from "@uoplan/planner";
import type { People, Section } from "@uoplan/data/schema";
import { courseSlug } from "@uoplan/data/words";
import { useState } from "react";
import { classType } from "../../app/classTypes.ts";
import { school, useData, useLoaded } from "../../app/data.ts";
import { letter, rating } from "../../app/format.ts";
import { listOf, patternText } from "../../app/patterns.ts";
import { planner, usePlan, useTerm } from "../../app/planner.ts";
import { sectionTimes } from "../../app/sections.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button, LinkButton } from "../../ui/Button.tsx";
import { Dialog } from "../../ui/Dialog.tsx";
import { Icon } from "../../ui/Icon.tsx";
import css from "./CourseDialog.module.css";
import { openSide } from "./side.ts";

const text = defineText({
  en: {
    choose: "Section",
    moves: (courses: string) => `Moves ${courses}`,
    more: (n: number) => `Show ${n} more`,
    unfit: (n: number) => `${n} that don’t fit`,
    unfitWhy: "They overlap your other classes, or your preferences rule them out.",
    full: "Full",
    waitlist: "Waitlist",
    closed: "Closed",
    average: "average",
    usually: "Often taught by",
    swap: "Swap",
    remove: "Remove",
    page: "Course page",
    never: "Remove and never suggest again",
    free: "Let uoplan choose the sections again",
  },
  fr: {
    choose: "Section",
    moves: (courses) => `Déplace ${courses}`,
    more: (n) => `En afficher ${n} de plus`,
    unfit: (n) => `${n} qui ne conviennent pas`,
    unfitWhy: "Elles chevauchent vos autres cours, ou vos préférences les excluent.",
    full: "Complète",
    waitlist: "Liste d’attente",
    closed: "Fermée",
    average: "moyenne",
    usually: "Souvent donné par",
    swap: "Remplacer",
    remove: "Retirer",
    page: "Page du cours",
    never: "Retirer et ne plus jamais suggérer",
    free: "Laisser uoplan choisir les sections",
  },
});

export default function CourseDialog({ code, onClose }: { code: string; onClose: () => void }) {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const course = useData()?.course(code);
  const snapshot = plan.snapshots[code];
  const chosen = plan.timetable[code] ?? {};
  const { value: swaps } = useLoaded(`${code} ${JSON.stringify(plan.timetable)}`, () =>
    planner.swaps(code),
  );
  if (!snapshot) return null;
  const { sections, people } = snapshot;
  const types = [...new Set(sections.map((s) => s.type))].map((type) => ({
    type,
    list: sections.filter((s) => s.type === type),
  }));
  // Where there is one section there is nothing to choose, so these share a list.
  const only = types.filter(({ list }) => list.length === 1);
  const act = (action: () => void) => () => {
    action();
    onClose();
  };
  const average =
    course && course.average > 0 && school.has.grades && `${letter(course.average)} ${t.average}`;
  return (
    <Dialog
      title={code}
      sub={
        <>
          {snapshot.title}
          {average && <span className={css.average}>{average}</span>}
        </>
      }
      onClose={onClose}
    >
      {only.length > 0 && (
        <ul className={css.list}>
          {only.map(({ type, list: [section] }) => (
            <li key={type} className={css.option}>
              <span className={css.type}>{classType(language, type)}</span>
              <Details section={section} people={people} />
            </li>
          ))}
        </ul>
      )}
      {types
        .filter((t) => !only.includes(t))
        .map(({ type, list }) => (
          <Choice
            key={type}
            code={code}
            title={types.length > 1 ? classType(language, type) : t.choose}
            sections={list}
            people={people}
            mine={chosen[type]}
            swapFor={(id) => swaps && (swapTo(swaps, chosen, type, id) ?? null)}
          />
        ))}
      {plan.pins[code] && (
        <Button look="quiet" onClick={() => void planner.unpin(code)}>
          {t.free}
        </Button>
      )}
      <button type="button" className={css.never} onClick={act(() => void planner.never(code))}>
        {t.never}
      </button>
      <div className={css.actions}>
        <Button icon="swap" onClick={act(() => openSide({ show: "swap", code }))}>
          {t.swap}
        </Button>
        <Button onClick={act(() => void planner.remove(code))}>{t.remove}</Button>
        <LinkButton
          to="/explore/course/$course"
          params={{ course: courseSlug(code) }}
          onClick={onClose}
        >
          {t.page}
        </LinkButton>
      </div>
    </Dialog>
  );
}

interface ChoiceProps {
  code: string;
  title: string;
  sections: Section[];
  people: People;
  mine: string | undefined;
  /** `undefined` while loading, `null` when the section does not fit. */
  swapFor: (id: string) => Swap | null | undefined;
}

const FEW = 4;

/** The sections of one type: the chosen one, those that fit, and the rest when asked for. */
function Choice({ code, title, sections, people, mine, swapFor }: ChoiceProps) {
  const t = useText(text);
  const language = useLanguage();
  const [count, setCount] = useState(FEW);
  const options = sections.map((section) => ({ section, swap: swapFor(section.id) }));
  const isMine = ({ section }: { section: Section }) => section.id === mine;
  const fitting = [...options.filter(isMine), ...options.filter((o) => !isMine(o) && o.swap)];
  const unfit = options.filter((o) => !isMine(o) && o.swap === null);
  return (
    <section>
      <h3>{title}</h3>
      <div className={css.list}>
        {fitting.slice(0, count).map(({ section, swap }) => (
          <button
            key={section.id}
            type="button"
            aria-pressed={section.id === mine}
            className={css.option}
            onClick={() => {
              if (section.id !== mine && swap) void planner.take(code, swap);
            }}
          >
            <span className={css.mark}>
              {section.id === mine && <Icon name="check" size={13} />}
            </span>
            <Details
              section={section}
              people={people}
              note={swap && swap.moves.length > 0 ? t.moves(listOf(language, swap.moves)) : ""}
            />
          </button>
        ))}
        {fitting.length > count && (
          <button type="button" className={css.more} onClick={() => setCount(fitting.length)}>
            {t.more(fitting.length - count)}
          </button>
        )}
      </div>
      {unfit.length > 0 && (
        <details className={css.unfit}>
          <summary>
            {t.unfit(unfit.length)}
            <Icon name="down" size={16} />
          </summary>
          <p className="mute small">{t.unfitWhy}</p>
          <ul className={css.list}>
            {unfit.map(({ section }) => (
              <li key={section.id} className={css.option}>
                <Details section={section} people={people} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** When a section meets, then who teaches it. */
function Details({ section, people, note }: { section: Section; people: People; note?: string }) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const professors = (section.professors ?? section.likely ?? []).map((ref) => {
    const [name, stars] = people[ref] ?? ["", 0];
    return stars ? `${name} ${rating(language, stars)}/5` : name;
  });
  const pattern = term && section.meetings[0] && patternOf(term, section.meetings[0]);
  const often = pattern ? patternText(language, pattern) : "";
  const taught = professors.length > 0 && (section.professors ? "" : `${t.usually} `);
  return (
    <>
      <span className="grow">
        <b>{[sectionTimes(language, section), often].filter(Boolean).join(", ")}</b>
        {section.topic && <span>{section.topic}</span>}
        {professors.length > 0 && (
          <span>
            {taught}
            {professors.join(", ")}
          </span>
        )}
        {note && <span className={css.moves}>{note}</span>}
      </span>
      {section.status && <span className={css.status}>{t[section.status]}</span>}
      <span className={css.id}>{section.id}</span>
    </>
  );
}
