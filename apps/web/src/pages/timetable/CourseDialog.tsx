/** A chosen course: its sections, and what can be done with it. */

import { swapTo } from "@uoplan/planner";
import type { Swap } from "@uoplan/planner";
import type { People, Section } from "@uoplan/data/schema";
import { slugify } from "@uoplan/data/words";
import { classType } from "../../app/classTypes.ts";
import { school, useData, useLoaded } from "../../app/data.ts";
import { letter, rating } from "../../app/format.ts";
import { listOf, patternText } from "../../app/patterns.ts";
import { planner, usePlan, useTerm } from "../../app/planner.ts";
import { sectionTimes } from "../../app/sections.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button, LinkButton } from "../../ui/Button.tsx";
import { Dialog } from "../../ui/Dialog.tsx";
import { patternOf } from "@uoplan/planner";
import css from "./CourseDialog.module.css";
import { openSide } from "./side.ts";

const text = defineText({
  en: {
    choose: "Choose a section",
    section: (id: string) => `Section ${id}`,
    yours: "Your section",
    stays: "Nothing else moves",
    moves: (courses: string) => `Moves ${courses}`,
    no: "Overlaps the rest, or is ruled out by your preferences",
    full: "Full",
    waitlist: "Waitlist",
    closed: "Closed",
    rating: "rating",
    average: "average",
    usually: "Often taught by",
    swap: "Swap",
    remove: "Remove",
    page: "Course page",
    never: "Remove and never suggest again",
    free: "Let uoplan choose the sections again",
  },
  fr: {
    choose: "Choisir une section",
    section: (id) => `Section ${id}`,
    yours: "Votre section",
    stays: "Rien d’autre ne bouge",
    moves: (courses) => `Déplace ${courses}`,
    no: "Chevauche le reste, ou exclue par vos préférences",
    full: "Complète",
    waitlist: "Liste d’attente",
    closed: "Fermée",
    rating: "évaluation",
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
  const types = [...new Set(sections.map((s) => s.type))];
  const act = (action: () => void) => () => {
    action();
    onClose();
  };
  return (
    <Dialog title={code} sub={snapshot.title} onClose={onClose}>
      {course && course.average > 0 && school.has.grades && (
        <p>
          <b>{letter(course.average)}</b> {t.average}
        </p>
      )}
      {types.map((type) => (
        <section key={type}>
          <h3>
            {types.length > 1 ? classType(language, type) : t.choose}
          </h3>
          <div className={css.sections}>
            {inOrder(sections, type, chosen[type]).map((section) => (
              <Option
                key={section.id}
                code={code}
                section={section}
                people={people}
                mine={chosen[type] === section.id}
                swap={swaps && (swapTo(swaps, chosen, type, section.id) ?? null)}
              />
            ))}
          </div>
        </section>
      ))}
      {plan.pins[code] && (
        <Button look="quiet" onClick={() => void planner.unpin(code)}>
          {t.free}
        </Button>
      )}
      <div className={css.actions}>
        <Button icon="swap" onClick={act(() => openSide({ show: "swap", code }))}>
          {t.swap}
        </Button>
        <Button onClick={act(() => void planner.remove(code))}>{t.remove}</Button>
        <LinkButton
          to="/explore/course/$course"
          params={{ course: slugify(code) }}
          onClick={onClose}
        >
          {t.page}
        </LinkButton>
      </div>
      <button type="button" className={css.never} onClick={act(() => void planner.never(code))}>
        {t.never}
      </button>
    </Dialog>
  );
}

/** The chosen section first. */
const inOrder = (sections: Section[], type: string, chosen: string | undefined): Section[] => {
  const list = sections.filter((s) => s.type === type);
  return [...list.filter((s) => s.id === chosen), ...list.filter((s) => s.id !== chosen)];
};

interface OptionProps {
  code: string;
  section: Section;
  people: People;
  mine: boolean;
  /** `undefined` while loading, `null` when it does not fit. */
  swap: Swap | null | undefined;
}

function Option({ code, section, people, mine, swap }: OptionProps) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const professors = section.professors ?? section.likely ?? [];
  const pattern = term && section.meetings[0] && patternOf(term, section.meetings[0]);
  const often = pattern ? patternText(language, pattern) : "";
  const note = mine
    ? t.yours
    : swap === null
      ? t.no
      : swap && (swap.moves.length > 0 ? t.moves(listOf(language, swap.moves)) : t.stays);
  return (
    <button
      type="button"
      aria-pressed={mine}
      disabled={!mine && !swap}
      className={css.option}
      onClick={() => {
        if (!mine && swap) void planner.take(code, swap);
      }}
    >
      <span className="grow">
        <span>
          <b>{t.section(section.id)}</b>{" "}
          {[sectionTimes(language, section), often].filter(Boolean).join(", ")}
        </span>
        {section.topic && <span>{section.topic}</span>}
        {professors.length > 0 && (
          <span className={css.people}>
            {!section.professors && `${t.usually} `}
            {professors.map((ref) => {
              const [name, stars] = people[ref] ?? ["", 0];
              return (
                <span key={ref}>
                  {name}
                  {stars ? ` ${rating(language, stars)}/5` : ""}
                </span>
              );
            })}
          </span>
        )}
        <span className={css.note}>{note ?? "…"}</span>
      </span>
      {section.status && <span className={css.status}>{t[section.status]}</span>}
    </button>
  );
}

