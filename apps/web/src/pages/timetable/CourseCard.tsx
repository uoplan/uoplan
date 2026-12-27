import { Link } from "@tanstack/react-router";
import { courseSlug } from "@uoplan/data/words";
import { useEffect, useRef } from "react";
import { school, useData } from "../../app/data.ts";
import { letter, titleIn } from "../../app/format.ts";
import { useGrowth } from "../../app/motion.ts";
import { planner, usePlan } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button, IconButton } from "../../ui/Button.tsx";
import css from "./CourseCard.module.css";
import { CoursePanel } from "./CoursePanel.tsx";
import { PanelHead } from "./PanelHead.tsx";
import { closeSide, closeWith, turnTo } from "./side.ts";
import type { CourseSide } from "./side.ts";
import { SwapPanel } from "./SwapPanel.tsx";
import { useEscape } from "./useEscape.ts";

const text = defineText({
  en: {
    average: "average",
    swap: "Swap course",
    remove: "Remove",
  },
  fr: {
    average: "moyenne",
    swap: "Remplacer",
    remove: "Retirer",
  },
});

/** On a phone, the course that is open has a sheet of its own. */
export function CourseSheet({ side }: { side: CourseSide }) {
  const { colors } = usePlan();
  const { code } = side;
  return (
    <>
      <PanelHead title={code} color={colors[code]} />
      <Inside side={side} isSheet />
    </>
  );
}

/** A little after `Fold` has opened it. */
const UNFOLDED = 320;

/** On a computer it unfolds under its row, which stays as it is. */
export function CourseCard({ side }: { side: CourseSide }) {
  const ref = useRef<HTMLDivElement>(null);
  useEscape();
  // It may have been opened from the week.
  useEffect(() => {
    const row = ref.current?.closest("li");
    if (!row?.contains(document.activeElement)) {
      row?.querySelector("button")?.focus({ preventScroll: true });
    }
    // Once it is as high as it gets.
    const timer = setTimeout(() => {
      const list = row?.parentElement?.closest("#side > *");
      const isHigher = row && list && row.offsetHeight > list.clientHeight;
      row?.scrollIntoView({ block: isHigher ? "start" : "nearest", behavior: "smooth" });
    }, UNFOLDED);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={css.card} ref={ref}>
      <Inside side={side} />
    </div>
  );
}

/** Its sections, or what could take its place. */
function Inside({ side: { show, code }, isSheet }: { side: CourseSide; isSheet?: boolean }) {
  const t = useText(text);
  const language = useLanguage();
  const { snapshots } = usePlan();
  const course = useData()?.course(code);
  const isSwap = show === "swap";
  const box = useGrowth<HTMLDivElement>(show);
  const turn = () => turnTo({ show: isSwap ? "course" : "swap", code });
  return (
    <>
      <div className={css.head}>
        <p className="grow">
          <Link
            to="/explore/course/$course"
            params={{ course: courseSlug(code) }}
            onClick={closeSide}
            className={css.title}
          >
            {titleIn(language, snapshots[code] ?? { title: code })}
          </Link>
          {course && course.average > 0 && school.has.grades && (
            <span className={css.average}>
              <b>{letter(course.average)}</b> {t.average}
            </span>
          )}
        </p>
        {!isSheet && (
          <IconButton
            icon="swap"
            label={t.swap}
            aria-pressed={isSwap}
            className={css.swap}
            onClick={turn}
          />
        )}
      </div>
      {/* On a computer the row above has a button to remove it. */}
      {isSheet && (
        <div className={css.actions}>
          <Button icon="swap" pressed={isSwap} onClick={turn}>
            {t.swap}
          </Button>
          <Button icon="close" onClick={() => closeWith(() => void planner.remove(code))}>
            {t.remove}
          </Button>
        </div>
      )}
      <div ref={box} className={css.inside}>
        {isSwap ? <SwapPanel key={code} code={code} /> : <CoursePanel key={code} code={code} />}
      </div>
    </>
  );
}
