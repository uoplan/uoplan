import { titleIn } from "../../app/format.ts";
import type { Course } from "@uoplan/data";
import { useState } from "react";
import { useLoaded } from "../../app/data.ts";
import { listOf } from "../../app/patterns.ts";
import { planner, usePlan } from "../../app/planner.ts";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { closeWith } from "./side.ts";
import css from "./SwapPanel.module.css";

const text = defineText({
  en: {
    search: "Search all courses",
    about: "These fit without moving your other classes, unless it says so.",
    moves: (courses: string) => `Moves ${courses}`,
    no: "Doesn’t fit",
  },
  fr: {
    search: "Chercher un cours",
    about: "Ces cours entrent sans déplacer les autres, sauf indication.",
    moves: (courses) => `Déplace ${courses}`,
    no: "N’entre pas",
  },
});

const SHOWN = 6;

/** What could take the place of a course. */
export function SwapPanel({ code }: { code: string }) {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const { list } = useSuggestions();
  const [found, setFound] = useState<Course[]>([]);
  const options = list && [...found, ...list.filter((c) => !found.includes(c))].slice(0, SHOWN);
  const codes = options?.map((c) => c.code) ?? [];
  const { value: fits } = useLoaded(`${code} ${codes.join()}`, () =>
    planner.fitting(codes, { instead: code, allowMoves: true }),
  );
  const take = (course: Course) => {
    void planner.exchange(code, course.code, closeWith);
  };
  return (
    <>
      <CourseSearch
        placeholder={t.search}
        except={plan.courses}
        onPick={(course) => setFound([course, ...found.filter((c) => c !== course)])}
      />
      <p className="mute small">{t.about}</p>
      <div className={css.list}>
        {options?.map((course) => {
          const fit = fits?.find((f) => f.course === course.code);
          return (
            <button
              key={course.code}
              type="button"
              disabled={fits && !fit}
              onClick={() => take(course)}
            >
              <span className="grow">
                <span className={css.head}>
                  <b>{course.code}</b>
                  {/* Beside the code, so that no row grows when it comes. */}
                  {fits && (!fit || fit.moves.length > 0) && (
                    <span>{fit ? t.moves(listOf(language, fit.moves)) : t.no}</span>
                  )}
                </span>
                <span className={css.title}>{titleIn(language, course)}</span>
              </span>
              <Icon name="swap" />
            </button>
          );
        }) ?? Array.from({ length: SHOWN }, (_, i) => <Skeleton key={i} height={57} />)}
      </div>
    </>
  );
}
