import { titleIn } from "../../app/format.ts";
import type { Course } from "@uoplan/data";
import { useDeferredValue, useState } from "react";
import { isOffered } from "../../app/courses.ts";
import { useData, useLoaded } from "../../app/data.ts";
import { listOf } from "../../app/patterns.ts";
import { planner, usePlan, useTerm } from "../../app/planner.ts";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import { SearchField } from "../../ui/SearchField.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { useCourseSearch } from "../../app/useCourseSearch.ts";
import { closeWith } from "./side.ts";
import css from "./SwapPanel.module.css";

const text = defineText({
  en: {
    search: "Swap for another course",
    none: (query: string) => `Nothing matches “${query}”`,
    moves: (courses: string) => `Moves ${courses}`,
    no: "Doesn’t fit",
  },
  fr: {
    search: "Remplacer par un autre cours",
    none: (query) => `Aucun résultat pour « ${query} »`,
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
  const term = useTerm();
  const [query, setQuery] = useState("");
  const typed = useDeferredValue(query.trim());
  const { direct, mentioned, looking } = useCourseSearch(useData(), typed);
  // What is typed takes the place of the suggestions.
  const found = [...direct, ...mentioned].filter(
    (c) => !plan.courses.includes(c.code) && isOffered(c, term?.id ?? null),
  );
  const options = typed ? found.slice(0, SHOWN) : list?.slice(0, SHOWN);
  const codes = options?.map((c) => c.code) ?? [];
  const { value: fits } = useLoaded(`${code} ${codes.join()}`, () =>
    planner.fitting(codes, { instead: code, allowMoves: true }),
  );
  const take = (course: Course) => {
    void planner.exchange(code, course.code, closeWith);
  };
  return (
    <>
      <SearchField label={t.search} value={query} onChange={setQuery} />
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
        {typed && !looking && options?.length === 0 && <p className="mute">{t.none(typed)}</p>}
      </div>
    </>
  );
}
