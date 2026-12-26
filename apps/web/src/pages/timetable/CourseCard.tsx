import { Link } from "@tanstack/react-router";
import { courseSlug } from "@uoplan/data/words";
import { useEffect, useRef } from "react";
import { school, useData } from "../../app/data.ts";
import { letter, titleIn } from "../../app/format.ts";
import { usePlan } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Choice } from "../../ui/Choice.tsx";
import css from "./CourseCard.module.css";
import { CoursePanel } from "./CoursePanel.tsx";
import { PanelHead } from "./PanelHead.tsx";
import { closeSide, turnTo } from "./side.ts";
import type { CourseSide } from "./side.ts";
import { SwapPanel } from "./SwapPanel.tsx";
import { useEscape } from "./useEscape.ts";

const text = defineText({
  en: {
    average: "average",
    page: "Course page",
    show: "Show",
    sections: "Sections",
    swap: "Swap course",
  },
  fr: {
    average: "moyenne",
    page: "Page du cours",
    show: "Afficher",
    sections: "Sections",
    swap: "Remplacer",
  },
});

/** On a phone, the course that is open has a sheet of its own. */
export function CourseSheet({ side }: { side: CourseSide }) {
  const language = useLanguage();
  const { snapshots, colors } = usePlan();
  const { code } = side;
  return (
    <>
      <PanelHead
        title={code}
        color={colors[code]}
        sub={titleIn(language, snapshots[code] ?? { title: "" })}
      />
      <Inside side={side} isSheet />
    </>
  );
}

/** On a computer it unfolds under its row, which stays as it is. */
export function CourseCard({ side }: { side: CourseSide }) {
  const language = useLanguage();
  const { snapshots } = usePlan();
  const ref = useRef<HTMLDivElement>(null);
  useEscape();
  // It may have been opened from the week.
  useEffect(() => {
    const row = ref.current?.parentElement;
    if (!row?.contains(document.activeElement)) {
      row?.querySelector("button")?.focus({ preventScroll: true });
    }
  }, []);
  return (
    <div className={css.card} ref={ref}>
      <p className={css.title}>{titleIn(language, snapshots[side.code] ?? { title: "" })}</p>
      <Inside side={side} />
    </div>
  );
}

/** Its sections, or what could take its place. */
function Inside({ side: { show, code }, isSheet }: { side: CourseSide; isSheet?: boolean }) {
  const t = useText(text);
  const course = useData()?.course(code);
  return (
    <>
      <p className={css.facts}>
        {course && course.average > 0 && school.has.grades && (
          <span>
            <b>{letter(course.average)}</b> {t.average}
          </span>
        )}
        <Link
          to="/explore/course/$course"
          params={{ course: courseSlug(code) }}
          onClick={closeSide}
        >
          {t.page}
        </Link>
      </p>
      <Choice
        label={t.show}
        hideLabel
        options={[
          ["course", t.sections],
          ["swap", t.swap],
        ]}
        value={show}
        onChoose={(next) => turnTo({ show: next, code })}
      />
      {show === "swap" ? (
        <SwapPanel key={code} code={code} />
      ) : (
        <CoursePanel key={code} code={code} canRemove={isSheet} />
      )}
    </>
  );
}
