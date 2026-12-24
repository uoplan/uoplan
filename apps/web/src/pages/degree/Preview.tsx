/** The degree page drawn without a degree: courses are ticked off, and the bars fill up. */

import { defaultTerm } from "@uoplan/planner";
import { termName } from "../../app/format.ts";
import { usePlanner } from "../../app/planner.ts";
import { keyOf, nextTerm, slotOf } from "../../app/termKeys.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import css from "./Preview.module.css";

const text = defineText({
  en: { needs: "What you still need", next: "Courses to take next" },
  fr: { needs: "Ce qu’il vous reste", next: "Cours à suivre ensuite" },
});

/** Courses per term: two that are done, the one being ticked off, and two to come. */
const TERMS = [4, 4, 4, 3, 2];
const NOW = 2;
/** The width of each requirement's name, in percent. */
const NEEDS = [34, 52, 41, 60, 30];

export function Preview() {
  const t = useText(text);
  const language = useLanguage();
  const terms = usePlanner((s) => s.terms);
  const upNext = terms.find((term) => term.id === defaultTerm(terms));
  const names: string[] = [];
  if (upNext) {
    let key = keyOf({ ...upNext, year: upNext.year - 1 });
    for (const _ of TERMS) {
      names.push(termName(language, slotOf(key)));
      key = nextTerm(key);
    }
  }
  return (
    <div aria-hidden="true" className={css.preview}>
      <div className={css.bar}>
        <span />
      </div>
      <div className={css.terms}>
        {TERMS.map((count, term) => (
          <div
            key={term}
            className={css.term}
            data-state={term < NOW ? "done" : term === NOW ? "now" : "later"}
          >
            <b>{names[term] ?? " "}</b>
            {Array.from({ length: count }, (_, i) => (
              <Course key={i} color={i} />
            ))}
          </div>
        ))}
      </div>
      <div className={css.columns}>
        <div className={css.panel}>
          <b>{t.needs}</b>
          {NEEDS.map((width, i) => (
            <div key={i} className={css.need}>
              <span className={css.word} style={{ width: `${width}%` }} />
              <div className={css.bar}>
                <span />
              </div>
            </div>
          ))}
        </div>
        <div className={css.panel}>
          <b>{t.next}</b>
          {[44, 58, 50].map((width) => (
            <div key={width} className={css.course}>
              <span className={css.word} style={{ width: 74 }} />
              <span className={css.word} style={{ width: `${width}%` }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const Course = ({ color }: { color: number }) => (
  <svg className={css.chip}>
    <rect className={css.fill} width="100%" height="40" fill={`var(--c${color})`} />
    <rect className={css.code} x="14" y="15" width="70" height="10" rx="5" />
    <svg x="100%" className={css.tick}>
      <path pathLength="1" d="M-32 20l6 6 11-12" />
    </svg>
  </svg>
);
