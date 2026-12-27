/** The grades of every term side by side, each term a column that can be picked. */

import { LETTERS } from "@uoplan/data/schema";
import type { TermId } from "@uoplan/data/schema";
import { useRef } from "react";
import { letter, number, shortTerm, termName } from "../app/format.ts";
import { bandOf } from "../app/grades.ts";
import { averageOf, studentsIn } from "../app/marks.ts";
import type { TermGrades } from "../app/marks.ts";
import { pastTerm, timeline } from "../app/pastTerm.ts";
import { defineText, plural, useLanguage, useText } from "../app/text.ts";
import { useClickAway } from "../app/useClickAway.ts";
import css from "./TermStrip.module.css";

const text = defineText({
  en: { label: "Grades by term", none: "no grades", student: "student", students: "students" },
  fr: {
    label: "Notes par session",
    none: "aucune note",
    student: "étudiant",
    students: "étudiants",
  },
});

/** The best at the bottom, where the columns are easiest to compare. */
const BANDS = ["failed", "low", "b", "a"] as const;

interface Props {
  terms: readonly TermGrades[];
  chosen: TermId | null;
  onChoose: (term: TermId | null) => void;
  /** The term under the pointer. */
  onPoint: (term: TermId | null) => void;
}

export function TermStrip({ terms, chosen, onChoose, onPoint }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  useClickAway(ref, chosen !== null, () => onChoose(null));
  const describe = (counts?: readonly number[]) => {
    if (!counts) return t.none;
    const students = studentsIn(counts);
    return `${letter(averageOf(counts))}, ${number(language, students)} ${plural(language, students, t.student, t.students)}`;
  };
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t.label}
      className={css.strip}
      onPointerLeave={() => onPoint(null)}
    >
      {timeline().map((term) => {
        const slot = pastTerm(term);
        const counts = terms.find((one) => one.term === term)?.counts;
        return (
          <button
            key={term}
            type="button"
            disabled={!counts}
            aria-label={`${termName(language, slot)}, ${describe(counts)}, ${shortTerm(language, slot)}`}
            aria-pressed={term === chosen}
            onPointerEnter={(event) =>
              event.pointerType === "mouse" && onPoint(counts ? term : null)
            }
            onClick={() => onChoose(term === chosen ? null : term)}
          >
            <span className={css.column}>{counts && <Bands counts={counts} />}</span>
            <span className={css.name}>{shortTerm(language, slot)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The share of each group of grades, on top of each other. */
const Bands = ({ counts }: Pick<TermGrades, "counts">) =>
  BANDS.map((band) => {
    const count = counts.reduce((sum, n, i) => sum + (bandOf(LETTERS[i]) === band ? n : 0), 0);
    return count > 0 && <i key={band} data-band={band} style={{ flexGrow: count }} />;
  });
