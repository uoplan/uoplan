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
import { PanelHead } from "./PanelHead.tsx";
import { closeWith } from "./side.ts";
import css from "./SwapPanel.module.css";

const text = defineText({
  en: {
    title: (code: string) => `Swap ${code}`,
    search: "Search all courses",
    stays: "Nothing else moves",
    moves: (courses: string) => `Moves ${courses}`,
    no: "Doesn’t fit",
  },
  fr: {
    title: (code) => `Remplacer ${code}`,
    search: "Chercher un cours",
    stays: "Rien d’autre ne bouge",
    moves: (courses) => `Déplace ${courses}`,
    no: "N’entre pas",
  },
});

export function SwapPanel({ code }: { code: string }) {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const { list } = useSuggestions();
  const [found, setFound] = useState<Course[]>([]);
  const options = list && [...found, ...list.filter((c) => !found.includes(c))].slice(0, 8);
  const codes = options?.map((c) => c.code) ?? [];
  const { value: fits } = useLoaded(`${code} ${codes.join()}`, () =>
    planner.fitting(codes, { instead: code, allowMoves: true }),
  );
  const take = (course: Course) => {
    void planner.exchange(code, course.code, closeWith);
  };
  return (
    <>
      <PanelHead
        title={t.title(code)}
        sub={titleIn(language, plan.snapshots[code] ?? { title: "" })}
      />
      <CourseSearch
        placeholder={t.search}
        except={plan.courses}
        onPick={(course) => setFound([course, ...found.filter((c) => c !== course)])}
      />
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
                <b>{course.code}</b>
                <span>{titleIn(language, course)}</span>
                {fits ? (
                  <span className={fit?.moves.length === 0 ? css.good : css.note}>
                    {!fit
                      ? t.no
                      : fit.moves.length > 0
                        ? t.moves(listOf(language, fit.moves))
                        : t.stays}
                  </span>
                ) : (
                  <Skeleton width={130} height={18} />
                )}
              </span>
              <Icon name="swap" />
            </button>
          );
        }) ?? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={88} />)}
      </div>
    </>
  );
}
