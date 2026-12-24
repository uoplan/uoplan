/** A chosen course: its sections, and what can be done with it. */

import { Link } from "@tanstack/react-router";
import { patternOf, swapTo } from "@uoplan/planner";
import type { Swap } from "@uoplan/planner";
import type { People, Section } from "@uoplan/data/schema";
import { termOf } from "@uoplan/data/term";
import { courseSlug } from "@uoplan/data/words";
import { useState } from "react";
import type { CSSProperties } from "react";
import { classType } from "../../app/classTypes.ts";
import { school, useData, useLoaded } from "../../app/data.ts";
import { letter, rating, titleIn } from "../../app/format.ts";
import { listOf, patternText } from "../../app/patterns.ts";
import { planner, usePlan, useTerm } from "../../app/planner.ts";
import { sectionTimes } from "../../app/sections.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Fold } from "../../ui/Fold.tsx";
import { Icon } from "../../ui/Icon.tsx";
import css from "./CoursePanel.module.css";
import { PanelHead } from "./PanelHead.tsx";
import { closeSide, closeWith, openSide } from "./side.ts";

const text = defineText({
  en: {
    change: "Change",
    changeOf: (type: string) => `Change the ${type.toLowerCase()}`,
    moves: (courses: string) => `Moves ${courses}`,
    more: (n: number) => `Show ${n} more`,
    fewer: "Show fewer",
    unfit: (n: number) => `${n} not available`,
    unfitWhy: "Full, overlapping your other classes, or ruled out by your preferences.",
    noFit: "Does not fit",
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
    change: "Changer",
    changeOf: (type) => `Changer : ${type.toLowerCase()}`,
    moves: (courses) => `Déplace ${courses}`,
    more: (n) => `En afficher ${n} de plus`,
    fewer: "En afficher moins",
    unfit: (n) => (n > 1 ? `${n} non disponibles` : `${n} non disponible`),
    unfitWhy: "Complètes, en conflit avec vos autres cours ou exclues par vos préférences.",
    noFit: "N’entre pas dans l’horaire",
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

export function CoursePanel({ code }: { code: string }) {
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
  const act = (action: () => void) => () => closeWith(action);
  const average =
    course && course.average > 0 && school.has.grades && `${letter(course.average)} ${t.average}`;
  return (
    <>
      <PanelHead
        title={code}
        color={plan.colors[code]}
        sub={
          <>
            {titleIn(language, snapshot)}
            <span className={css.facts}>
              {average && <b>{average}</b>}
              <Link
                to="/explore/course/$course"
                params={{ course: courseSlug(code) }}
                onClick={closeSide}
              >
                {t.page}
              </Link>
            </span>
          </>
        }
      />
      <ul
        className={css.classes}
        style={{ "--tint": `var(--c${plan.colors[code]})` } as CSSProperties}
      >
        {types.map((type) => (
          <Class
            key={type}
            code={code}
            type={type}
            sections={sections}
            people={people}
            mine={chosen[type]}
            swapFor={(id) => swaps && (swapTo(swaps, chosen, type, id) ?? null)}
          />
        ))}
      </ul>
      <Fold open={Boolean(plan.pins[code])} gap="14px" className={css.free}>
        <Button look="quiet" onClick={() => void planner.unpin(code)}>
          {t.free}
        </Button>
      </Fold>
      <div className={css.actions}>
        <Button icon="swap" onClick={() => openSide({ show: "swap", code })}>
          {t.swap}
        </Button>
        <Button onClick={act(() => void planner.remove(code))}>{t.remove}</Button>
      </div>
      <button type="button" className={css.never} onClick={act(() => void planner.never(code))}>
        {t.never}
      </button>
    </>
  );
}

interface ClassProps {
  code: string;
  type: string;
  /** Those of the whole course. */
  sections: Section[];
  people: People;
  mine: string | undefined;
  /** `undefined` while loading, `null` when the section does not fit. */
  swapFor: (id: string) => Swap | null | undefined;
}

const FEW = 5;

/** The lecture, say: when it is, and when it could be instead. */
function Class({ code, type, sections, people, mine, swapFor }: ClassProps) {
  const t = useText(text);
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  const [showsUnfit, setShowsUnfit] = useState<boolean>();
  const name = classType(language, type);
  const current = sections.find((s) => s.type === type && s.id === mine);
  const others = sections
    .filter((s) => s.type === type && s !== current)
    .map((section) => ({ section, swap: swapFor(section.id) }));
  const fitting = others.filter((o) => o.swap);
  const unfit = others.filter((o) => o.swap === null);
  // With nothing to choose from, the reason is what one came for.
  const hasUnfitOpen = showsUnfit ?? fitting.length === 0;
  const option = ({ section, swap }: (typeof others)[number]) => (
    <button
      key={section.id}
      type="button"
      className={css.option}
      onClick={() => {
        if (swap) void planner.take(code, swap);
        setOpen(false);
      }}
    >
      <Details
        code={code}
        section={section}
        people={people}
        note={swap && swap.moves.length > 0 ? t.moves(listOf(language, swap.moves)) : ""}
      />
    </button>
  );
  return (
    <li>
      <div className={css.class}>
        {current ? (
          <Details code={code} section={current} people={people} name={name} />
        ) : (
          <span className={`grow ${css.details}`}>
            <span>{name}</span>
            <b>{t.noFit}</b>
          </span>
        )}
        {others.length > 0 && (
          <button
            type="button"
            className={css.change}
            aria-label={t.changeOf(name)}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {t.change}
            <Icon name="down" size={16} />
          </button>
        )}
      </div>
      <Fold open={open}>
        <div className={css.others}>
          {fitting.slice(0, FEW).map(option)}
          {fitting.length > FEW && (
            <>
              <Fold open={showsAll} gap="6px">
                <div className={css.rest}>{fitting.slice(FEW).map(option)}</div>
              </Fold>
              <button
                type="button"
                className={css.more}
                aria-expanded={showsAll}
                onClick={() => setShowsAll(!showsAll)}
              >
                {showsAll ? t.fewer : t.more(fitting.length - FEW)}
                <Icon name="down" size={16} />
              </button>
            </>
          )}
          {unfit.length > 0 && (
            <>
              <button
                type="button"
                className={css.more}
                aria-expanded={hasUnfitOpen}
                onClick={() => setShowsUnfit(!hasUnfitOpen)}
              >
                {t.unfit(unfit.length)}
                <Icon name="down" size={16} />
              </button>
              <Fold open={hasUnfitOpen} gap="6px">
                <div className={css.rest}>
                  <p className="mute small">{t.unfitWhy}</p>
                  {unfit.map(({ section }) => (
                    <div key={section.id} className={css.unfit}>
                      <Details code={code} section={section} people={people} />
                    </div>
                  ))}
                </div>
              </Fold>
            </>
          )}
        </div>
      </Fold>
    </li>
  );
}

interface DetailsProps {
  code: string;
  section: Section;
  people: People;
  /** What kind of class it is, where that is not clear. */
  name?: string;
  note?: string;
}

/** When a section meets, then who teaches it. */
function Details({ code, section, people, name, note }: DetailsProps) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const professors = (section.professors ?? section.likely ?? []).map((ref) => {
    const [who, stars] = people[ref] ?? ["", 0];
    return stars ? `${who} ${rating(language, stars)}/5` : who;
  });
  const pattern = term && section.meetings[0] && patternOf(termOf(term, code), section.meetings[0]);
  const often = pattern ? patternText(language, pattern) : "";
  const taught = professors.length > 0 && !section.professors ? `${t.usually} ` : "";
  return (
    <span className={`grow ${css.details}`}>
      {name && (
        <span>
          {name} {section.id}
        </span>
      )}
      <b>
        {[sectionTimes(language, section), often].filter(Boolean).join(", ")}
        {!name && <i>{section.id}</i>}
        {section.status && <em>{t[section.status]}</em>}
      </b>
      {section.topic && <span>{section.topic}</span>}
      {professors.length > 0 && (
        <span>
          {taught}
          {professors.join(", ")}
        </span>
      )}
      {section.note && (
        <span lang="en" className="clamp" title={section.note}>
          {section.note}
        </span>
      )}
      {note && <span className={css.moves}>{note}</span>}
    </span>
  );
}
