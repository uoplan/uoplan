/** Finds a course from any page of a phone, to open it or to add it. */

import { useRouterState } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { useData } from "../../app/data.ts";
import { closeOverlay, useOverlay } from "../../app/overlay.ts";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useText } from "../../app/text.ts";
import { useCourseSearch } from "../../app/useCourseSearch.ts";
import { Dialog } from "../../ui/Dialog.tsx";
import { SearchField } from "../../ui/SearchField.tsx";
import { CourseList } from "./CourseRow.tsx";
import { Professors, useProfessors } from "./Professors.tsx";
import css from "./SearchSheet.module.css";

const text = defineText({
  en: {
    title: "Find a course",
    search: "Code, name or professor",
    none: "Nothing matches. Try a shorter search.",
  },
  fr: {
    title: "Trouver un cours",
    search: "Code, nom ou professeur",
    none: "Aucun résultat. Raccourcissez la recherche.",
  },
});

const SHOWN = 20;

/** Must run in the tap itself: an iPhone opens its keyboard for nothing later. */
export const openSearch = (): void => useOverlay.setState({ overlay: <SearchSheet /> });

function SearchSheet() {
  const t = useText(text);
  const field = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const typed = useDeferredValue(query.trim());
  const { direct, mentioned, looking } = useCourseSearch(useData(), typed);
  const professors = useProfessors(typed);
  const { list: suggested = [] } = useSuggestions();
  const courses = (typed ? [...direct, ...mentioned] : suggested).slice(0, SHOWN);
  const people = professors && professors.length > 0 && (
    <Professors key={typed} list={professors} />
  );
  // After the dialog has opened, which takes the focus.
  useEffect(() => field.current?.querySelector("input")?.focus(), []);
  // Another page was opened from the list, or with the back button.
  const href = useRouterState({ select: (s) => s.location.href });
  const [openedAt] = useState(href);
  useEffect(() => {
    if (href !== openedAt) useOverlay.setState({ overlay: null });
  }, [href, openedAt]);
  return (
    <Dialog title={t.title} onClose={closeOverlay}>
      <div ref={field}>
        <SearchField label={t.search} value={query} onChange={setQuery} />
      </div>
      <div className={css.results}>
        {direct.length === 0 && people}
        {courses.length > 0 && <CourseList key={typed} courses={courses} />}
        {direct.length > 0 && people}
        {typed && !looking && professors && !people && courses.length === 0 && (
          <p className="mute">{t.none}</p>
        )}
      </div>
    </Dialog>
  );
}
