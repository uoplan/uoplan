import type { CourseCode, Term } from "@uoplan/data/schema";
import type { SchoolData } from "@uoplan/data";
import type { PrerequisiteStatus } from "@uoplan/degree";
import { animate, useGrowth } from "../../app/motion.ts";
import { useHere } from "../../app/place.ts";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { termName } from "../../app/format.ts";
import { planner, usePlanner } from "../../app/planner.ts";
import { passTerm, planLater, termCards } from "../../app/studied.ts";
import type { StudiedCourse, TermCard } from "../../app/studied.ts";
import { keyOf, slotOf } from "../../app/termKeys.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { AddCourse } from "./AddCourse.tsx";
import { CourseLink } from "./Courses.tsx";
import { missingText } from "./missingText.ts";
import { Slot } from "./Slot.tsx";
import css from "./Terms.module.css";
import { editDegree } from "./useDegree.ts";

const text = defineText({
  en: {
    terms: "Terms",
    earlier: "Passed earlier",
    done: "Done",
    current: "In progress",
    open: (term: string) => `Open the ${term} timetable`,
    choose: "Choose courses",
    passed: "I passed these",
    remove: (code: string) => `Remove ${code}`,
    needs: (what: string) => (what ? `Needs ${what} first` : "Prerequisite missing"),
    away: "Not offered this term",
    more: (n: number) => `${n} earlier ${n === 1 ? "term" : "terms"}`,
    fewer: "Hide earlier terms",
  },
  fr: {
    terms: "Sessions",
    earlier: "Réussis auparavant",
    done: "Terminé",
    current: "En cours",
    open: (term) => `Ouvrir l’horaire : ${term}`,
    choose: "Choisir des cours",
    passed: "J’ai réussi ces cours",
    remove: (code) => `Retirer ${code}`,
    needs: (what) => (what ? `Exige d’abord ${what}` : "Préalable manquant"),
    away: "Pas offert à cette session",
    more: (n) => (n === 1 ? "1 session antérieure" : `${n} sessions antérieures`),
    fewer: "Masquer les sessions antérieures",
  },
});

/** How many finished terms are shown before the others are asked for. */
const FINISHED = 2;

interface Props {
  data: SchoolData;
  courses: readonly StudiedCourse[];
  upNext: Term;
  /** Prerequisites that will not be met, by course. */
  missing?: ReadonlyMap<CourseCode, PrerequisiteStatus>;
  /** Whether to show the courses of no term in particular. */
  withEarlier: boolean;
}

export function Terms({ data, courses, upNext, missing, withEarlier }: Props) {
  const t = useText(text);
  const [today] = useState(() => new Date());
  const [showsAll, setShowsAll] = useHere("all terms", false);
  const cards = termCards(courses, keyOf(upNext), today).filter((card) => card.key || withEarlier);
  const finished = cards.filter((card) => card.key && card.state === "done");
  const earlier = new Set(finished.slice(0, -FINISHED));
  // What has no term goes with them: it was longer ago still.
  const isEarlier = (card: TermCard) => earlier.size > 0 && (!card.key || earlier.has(card));
  return (
    <section className={css.terms}>
      <h2 className="hidden">{t.terms}</h2>
      {earlier.size > 0 && (
        <Button
          className={css.earlier}
          look="quiet"
          icon="down"
          aria-expanded={showsAll}
          onClick={() => animate("swap", () => setShowsAll(!showsAll))}
        >
          {showsAll ? t.fewer : t.more(earlier.size)}
        </Button>
      )}
      {cards.map(
        (card) =>
          (showsAll || !isEarlier(card)) && (
            <Card key={card.key ?? ""} {...{ data, card, missing }} />
          ),
      )}
    </section>
  );
}

interface CardProps extends Pick<Props, "data" | "missing"> {
  card: TermCard;
}

function Card({ data, card, missing }: CardProps) {
  const t = useText(text);
  const language = useLanguage();
  const navigate = useNavigate();
  const { key, state, courses } = card;
  const box = useGrowth<HTMLElement>(courses.length);
  // A term with a timetable is filled there.
  const term = usePlanner((s) => s.terms.find((other) => keyOf(other) === key));
  const isOpen = term && state !== "done" && data.term(term.id);

  const open = async (chosen: Term) => {
    void navigate({ to: "/schedule" });
    await planner.chooseTerm(chosen.id);
  };
  const name = key ? termName(language, slotOf(key)) : t.earlier;
  return (
    <section ref={box} className={css.card} data-state={state}>
      <div className={css.head}>
        <h3>{name}</h3>
        {state === "done" && <span className="hidden">{t.done}</span>}
        {state === "current" && <span className={css.tag}>{t.current}</span>}
        {isOpen && (
          // Covers the whole head, so the name of the term opens it too.
          <button type="button" aria-label={t.open(name)} onClick={() => void open(term)}>
            <Icon name="right" size={16} />
          </button>
        )}
      </div>
      {courses.length > 0 && (
        <ul className={css.courses}>
          {courses.map((course, i) => {
            const status = missing?.get(course.code);
            const isAway =
              isOpen &&
              state !== "current" &&
              course.from === "later" &&
              !data.course(course.code)?.terms.includes(term.id);
            const problem = isAway ? t.away : status && t.needs(missingText(language, status));
            return (
              <li key={`${course.code} ${i}`}>
                <Chip course={course} isNext={state === "next"} problem={problem || undefined} />
              </li>
            );
          })}
        </ul>
      )}
      {isOpen && state === "next" && courses.length === 0 && (
        <Slot icon="plus" onClick={() => void open(term)}>
          {t.choose}
        </Slot>
      )}
      {!isOpen && state === "later" && key && <AddCourse term={key} />}
      {card.isOver && key && (
        <Slot icon="check" onClick={() => editDegree((degree) => passTerm(degree, key, courses))}>
          {t.passed}
        </Slot>
      )}
    </section>
  );
}

interface ChipProps {
  course: StudiedCourse;
  isNext: boolean;
  /** Why it may not be possible to take it then. */
  problem?: string;
}

function Chip({ course, isNext, problem }: ChipProps) {
  const t = useText(text);
  const { code, from, term, color } = course;
  const drop = () =>
    editDegree((degree) =>
      planLater(
        degree,
        term ?? "",
        (degree.later[term ?? ""] ?? []).filter((c) => c !== code),
      ),
    );
  return (
    <div className={`${css.chip} ${isNext && color !== undefined ? `color-${color}` : ""}`}>
      {from === "passed" && <Icon name="check" />}
      <CourseLink code={code} />
      {from === "later" && (
        <button type="button" aria-label={t.remove(code)} onClick={drop}>
          <Icon name="close" size={14} />
        </button>
      )}
      {problem && <p>{problem}</p>}
    </div>
  );
}
