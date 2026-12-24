import type { CourseCode, Term } from "@uoplan/data/schema";
import type { SchoolData } from "@uoplan/data";
import type { PrerequisiteStatus } from "@uoplan/degree";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { termName } from "../../app/format.ts";
import { planner, usePlanner } from "../../app/planner.ts";
import { passTerm, planLater, termCards } from "../../app/studied.ts";
import type { StudiedCourse, TermCard } from "../../app/studied.ts";
import { keyOf, slotOf } from "../../app/termKeys.ts";
import type { TermKey } from "../../app/termKeys.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { AddDialog } from "./AddDialog.tsx";
import { CourseLink } from "./CourseLine.tsx";
import { missingText } from "./missingText.ts";
import css from "./Terms.module.css";
import { editDegree } from "./useDegree.ts";

const text = defineText({
  en: {
    terms: "Terms",
    earlier: "Passed earlier",
    done: "Done",
    current: "In progress",
    next: "Up next",
    open: "Open timetable",
    add: "Add course",
    passed: "I passed these",
    remove: (code: string) => `Remove ${code}`,
    needs: (what: string) => (what ? `Needs ${what} first` : "Prerequisite missing"),
    away: "Not offered this term",
  },
  fr: {
    terms: "Sessions",
    earlier: "Réussis auparavant",
    done: "Terminé",
    current: "En cours",
    next: "À venir",
    open: "Ouvrir l’horaire",
    add: "Ajouter un cours",
    passed: "J’ai réussi ces cours",
    remove: (code) => `Retirer ${code}`,
    needs: (what) => (what ? `Exige d’abord ${what}` : "Préalable manquant"),
    away: "Pas offert à cette session",
  },
});

interface Props {
  data: SchoolData;
  courses: readonly StudiedCourse[];
  upNext: Term;
  /** Prerequisites that will not be met, by course. */
  missing?: ReadonlyMap<CourseCode, PrerequisiteStatus>;
}

export function Terms({ data, courses, upNext, missing }: Props) {
  const t = useText(text);
  const [today] = useState(() => new Date());
  const [adding, setAdding] = useState<TermKey>();
  return (
    <section className={css.terms}>
      <h2 className="hidden">{t.terms}</h2>
      {termCards(courses, keyOf(upNext), today).map((card) => (
        <Card key={card.key ?? ""} {...{ data, card, missing }} onAdd={setAdding} />
      ))}
      {adding && <AddDialog term={adding} onClose={() => setAdding(undefined)} />}
    </section>
  );
}

interface CardProps extends Pick<Props, "data" | "missing"> {
  card: TermCard;
  onAdd: (key: TermKey) => void;
}

function Card({ data, card, missing, onAdd }: CardProps) {
  const t = useText(text);
  const language = useLanguage();
  const navigate = useNavigate();
  const { key, state, courses } = card;
  // A term with a timetable is filled there.
  const term = usePlanner((s) => s.terms.find((other) => keyOf(other) === key));
  const isOpen = term && state !== "done" && data.term(term.id);

  const open = async (chosen: Term) => {
    void navigate({ to: "/" });
    await planner.chooseTerm(chosen.id);
    await addPlanned(data, chosen);
  };
  return (
    <section className={css.card} data-state={state}>
      <div className={css.head}>
        <h3>{key ? termName(language, slotOf(key)) : t.earlier}</h3>
        {state !== "later" && <span className={css.tag}>{t[state]}</span>}
      </div>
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
              <Chip course={course} isNext={state === "next"} />
              {problem && (
                <p className={css.problem}>
                  <Icon name="warning" size={14} />
                  {problem}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {isOpen && (
        <Button
          look={state === "next" ? "primary" : "plain"}
          className={css.action}
          onClick={() => void open(term)}
        >
          {t.open}
        </Button>
      )}
      {!isOpen && state === "later" && key && (
        <Button icon="plus" className={`${css.action} ${css.add}`} onClick={() => onAdd(key)}>
          {t.add}
        </Button>
      )}
      {card.isOver && key && (
        <Button
          icon="check"
          className={css.action}
          onClick={() => editDegree((degree) => passTerm(degree, key, courses))}
        >
          {t.passed}
        </Button>
      )}
    </section>
  );
}

function Chip({ course, isNext }: { course: StudiedCourse; isNext: boolean }) {
  const t = useText(text);
  const { code, from, term, color } = course;
  const remove = () =>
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
        <button type="button" aria-label={t.remove(code)} onClick={remove}>
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  );
}

/** Moves the courses planned for a term into its timetable, now that it has one. */
async function addPlanned(data: SchoolData, term: Term): Promise<void> {
  const codes = planner.store.getState().degree?.later[keyOf(term)] ?? [];
  const isGiven = (code: CourseCode) => data.course(code)?.terms.includes(term.id) ?? false;
  if (!codes.some(isGiven)) return;
  for (const code of codes.filter(isGiven)) await planner.add(code);
  editDegree((degree) =>
    planLater(
      degree,
      keyOf(term),
      codes.filter((code) => !isGiven(code)),
    ),
  );
}
