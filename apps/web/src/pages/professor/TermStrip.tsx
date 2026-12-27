/** The grades of every term side by side, each term a column that can be picked. */

import { LETTERS } from "@uoplan/data/schema";
import type { TermId } from "@uoplan/data/schema";
import { letter, number, shortTerm, termName } from "../../app/format.ts";
import { bandOf } from "../../app/grades.ts";
import { averageOf, studentsIn } from "../../app/marks.ts";
import { pastTerm } from "../../app/pastTerm.ts";
import { useClickAway } from "../../app/useClickAway.ts";
import { useWidth } from "../../app/useWidth.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import type { TermGrades } from "./taught.ts";
import css from "./TermStrip.module.css";

const text = defineText({
  en: { label: "Grades by term", student: "student", students: "students" },
  fr: { label: "Notes par session", student: "étudiant", students: "étudiants" },
});

/** The best at the bottom, where the columns are easiest to compare. */
const BANDS = ["failed", "low", "b", "a"] as const;

/** From this width in pixels, a term has room for a chart of every grade. */
const CHART = 66;

/** Below this width, only the first and the last term have room for a name. */
const NAMED = 32;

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
  const [ref, width] = useWidth<HTMLDivElement>();
  useClickAway(ref, chosen !== null, () => onChoose(null));
  const each = width / terms.length;
  const charts = each >= CHART;
  // One scale for all, so that they compare.
  const top = Math.max(...terms.map(({ counts }) => Math.max(...counts) / studentsIn(counts)));
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t.label}
      className={css.strip}
      data-charts={charts || undefined}
      data-many={each < NAMED || undefined}
      onPointerLeave={() => onPoint(null)}
    >
      {terms.map(({ term, counts }) => {
        const slot = pastTerm(term);
        const students = studentsIn(counts);
        const people = `${number(language, students)} ${plural(language, students, t.student, t.students)}`;
        return (
          <button
            key={term}
            type="button"
            aria-label={`${termName(language, slot)}, ${letter(averageOf(counts))}, ${people}`}
            aria-pressed={term === chosen}
            onPointerEnter={(event) => event.pointerType === "mouse" && onPoint(term)}
            onClick={() => onChoose(term === chosen ? null : term)}
          >
            {charts ? <Bars counts={counts} top={top} /> : <Bands counts={counts} />}
            <span className={css.name}>{shortTerm(language, slot)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The share of each group of grades, on top of each other. */
const Bands = ({ counts }: Pick<TermGrades, "counts">) => (
  <span className={css.column}>
    {BANDS.map((band) => {
      const count = counts.reduce((sum, n, i) => sum + (bandOf(LETTERS[i]) === band ? n : 0), 0);
      return count > 0 && <i key={band} data-band={band} style={{ flexGrow: count }} />;
    })}
  </span>
);

/** The share of each grade, from the worst to the best as in the chart below. */
const Bars = ({ counts, top }: Pick<TermGrades, "counts"> & { top: number }) => (
  <span className={css.column}>
    {LETTERS.map((name, i) => (
      <i
        key={name}
        data-band={bandOf(name)}
        style={{ height: `${(counts[i] / studentsIn(counts) / top) * 100}%` }}
      />
    )).toReversed()}
  </span>
);
