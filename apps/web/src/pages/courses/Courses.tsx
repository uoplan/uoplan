import { useKept } from "../../app/useKept.ts";
import { Link, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { school, useLoaded } from "../../app/data.ts";
import { Failed } from "../../app/Failed.tsx";
import { nameIn, number } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { listOf } from "../../app/patterns.ts";
import { usePlanner } from "../../app/planner.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Fold } from "../../ui/Fold.tsx";
import { SearchField } from "../../ui/SearchField.tsx";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { Browse } from "./Browse.tsx";
import { Chosen } from "./Chosen.tsx";
import { CourseList } from "./CourseRow.tsx";
import css from "./Courses.module.css";
import { FilterPanel } from "./FilterPanel.tsx";
import {
  countInPanel,
  GRADUATE,
  isFiltering,
  levelAddress,
  levelsIn,
  setFilters,
  useFilters,
} from "./filters.ts";
import { Professors, useProfessors } from "./Professors.tsx";
import { useResults } from "./useResults.ts";

const text = defineText({
  en: {
    title: "Find a course",
    compare: "Compare courses",
    trends: "Grade trends",
    search: "Search by code, name or professor",
    needed: "I still need",
    fits: "Fits my timetable",
    highGrades: "Lots of A grades",
    level: (levels: string) => `${levels} level`,
    more: "More filters",
    course: "course",
    courses: "courses",
    none: "Nothing matches. Try a shorter search or turn off a filter.",
    noCourse: "No course matches.",
    filterOff: (name: string) => `Stop showing only ${name}`,
  },
  fr: {
    title: "Trouver un cours",
    compare: "Comparer des cours",
    trends: "Évolution des notes",
    search: "Chercher par code, nom ou professeur",
    needed: "Il me reste à faire",
    fits: "Entre dans mon horaire",
    highGrades: "Beaucoup de A",
    level: (levels) => `Niveau ${levels}`,
    more: "Plus de filtres",
    course: "cours",
    courses: "cours",
    none: "Aucun résultat. Raccourcissez la recherche ou retirez un filtre.",
    noCourse: "Aucun cours ne correspond.",
    filterOff: (name) => `Ne plus afficher seulement ${name}`,
  },
});

export function Courses() {
  const t = useText(text);
  return (
    <Page title={t.title}>
      <div className={css.head}>
        <h1>{t.title}</h1>
        <Link to="/explore/compare/$what" params={{ what: "courses" }}>
          {t.compare}
        </Link>
        {school.has.grades && <Link to="/trends">{t.trends}</Link>}
      </div>
      <div className={css.columns}>
        <Finder />
        <Chosen />
      </div>
    </Page>
  );
}

/** What is typed, kept in the address so that it can be shared and gone back to. */
function useQuery(): [string, (query: string) => void] {
  const { q = "" } = useSearch({ from: "/explore" });
  const navigate = useNavigate({ from: "/explore" });
  const router = useRouter();
  const [typed, setTyped] = useState(q);
  const sent = useRef(q);
  useEffect(() => {
    if (typed.trim() === sent.current) return;
    // Not at every letter: browsers limit how often an address may change.
    const timer = setTimeout(() => {
      // Someone who chose a course at once is on the way to another page.
      if (router.latestLocation.pathname !== router.state.resolvedLocation?.pathname) return;
      sent.current = typed.trim();
      void navigate({
        search: (search) => ({ ...search, q: sent.current || undefined }),
        replace: true,
        resetScroll: false,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [typed, navigate, router]);
  useEffect(() => {
    // The address changed by itself, as with the back button.
    if (q === sent.current) return;
    sent.current = q;
    setTyped(q);
  }, [q]);
  return [typed, setTyped];
}

function Finder() {
  const t = useText(text);
  const language = useLanguage();
  const base = useLoaded("data", (loaded) => loaded);
  const data = base.value;
  const navigate = useNavigate({ from: "/explore" });
  const [query, setQuery] = useQuery();
  const typed = useDeferredValue(query.trim());
  const search = useSearch({ from: "/explore" });
  const subject = search.subject?.toUpperCase();
  const kept = useFilters();
  const filters = useMemo(
    () => ({ ...kept, levels: levelsIn(search.level) }),
    [kept, search.level],
  );
  const hasDegree = usePlanner((s) => (s.degree?.programs.length ?? 0) > 0);
  const hasCourses = usePlanner((s) => (s.term && s.plans[s.term]?.courses.length) || 0) > 0;
  const inPanel = countInPanel(filters);
  const [isOpen, setOpen] = useState(false);

  const results = useResults(data, typed, subject, filters);
  const professors = useProfessors(typed);
  const isStart = typed === "" && !subject && !isFiltering(filters);
  // The last ones stay until the next are there.
  const courses = useKept(isStart ? undefined : results.courses);
  const people = professors && professors.length > 0 && (
    <Professors key={typed} list={professors} />
  );
  const chosenSubject = subject && data?.subjects.get(subject);

  const change = (changes: { subject?: string; level?: string }) =>
    void navigate({
      search: (now) => ({ ...now, ...changes }),
      replace: true,
      resetScroll: false,
    });
  const levelNames = filters.levels?.map((n) => `${n}000${n === GRADUATE ? "+" : ""}`);
  const levelText = levelNames && t.level(listOf(language, levelNames, "or"));
  const toggle = (name: "needed" | "fits" | "highGrades") => (
    <Button pressed={filters[name] === true} onClick={() => setFilters({ [name]: !filters[name] })}>
      {t[name]}
    </Button>
  );
  return (
    <div className={css.finder}>
      <SearchField label={t.search} value={query} onChange={setQuery} />
      <div className={css.bar}>
        <div className={css.chips}>
          {chosenSubject && (
            <Button
              pressed
              aria-label={t.filterOff(nameIn(language, chosenSubject))}
              onClick={() => change({ subject: undefined })}
            >
              {nameIn(language, chosenSubject)}
            </Button>
          )}
          {levelText && (
            <Button
              pressed
              aria-label={t.filterOff(levelText)}
              onClick={() => change({ level: undefined })}
            >
              {levelText}
            </Button>
          )}
          {hasDegree && toggle("needed")}
          {hasCourses && toggle("fits")}
          {school.has.grades && toggle("highGrades")}
          <Button
            icon="tune"
            pressed={inPanel > 0 || undefined}
            aria-expanded={isOpen}
            onClick={() => setOpen(!isOpen)}
          >
            {t.more}
            {inPanel > 0 && ` (${inPanel})`}
          </Button>
        </div>
        {!isStart && courses && (
          <span role="status" className={css.count}>
            {number(language, courses.length)}
            {results.hasMore && "+"} {plural(language, courses.length, t.course, t.courses)}
          </span>
        )}
      </div>
      {data && (
        <Fold open={isOpen} gap="14px">
          <FilterPanel
            data={data}
            filters={filters}
            subject={subject}
            onSubject={(chosen) => change({ subject: chosen })}
            onLevels={(levels) => change({ level: levelAddress(levels) })}
            onClear={() => change({ subject: undefined, level: undefined })}
          />
        </Fold>
      )}
      {base.failed ? (
        <Failed retry={base.retry} />
      ) : isStart ? (
        <Browse data={data} />
      ) : results.failed ? (
        <Failed retry={results.retry} />
      ) : (
        <>
          {!results.isDirect && people}
          {!courses ? (
            <Skeleton height={600} />
          ) : courses.length > 0 ? (
            <ShowMore
              key={JSON.stringify([typed, subject, filters])}
              total={courses.length}
              step={30}
            >
              {(shown) => <CourseList courses={courses.slice(0, shown)} />}
            </ShowMore>
          ) : (
            <p className={`card ${css.none}`}>{people ? t.noCourse : t.none}</p>
          )}
          {results.isDirect && people}
        </>
      )}
    </div>
  );
}
