import { useState } from "react";
import { classSlots } from "@uoplan/planner";
import { Link, useNavigate } from "@tanstack/react-router";
import { Failed } from "../../app/Failed.tsx";
import { termName, titleIn } from "../../app/format.ts";
import { openOverlay } from "../../app/overlay.ts";
import { school } from "../../app/data.ts";
import { useTitle } from "../../app/Page.tsx";
import { planner, usePlan, usePlanner, useTerm } from "../../app/planner.ts";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { CourseFacts } from "../../ui/CourseFacts.tsx";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { CourseIcon } from "../../ui/FacultyIcon.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { SmallWeek } from "../../ui/SmallWeek.tsx";
import css from "./Home.module.css";
import { TermSelect } from "../timetable/TermSelect.tsx";

/** On a phone the keyboard would cover half of the page. */
const hasMouse = matchMedia("(hover: hover)").matches;

const SHOWN = 6;

const text = defineText({
  en: {
    title: (term: string) => `What are you taking in ${term}?`,
    noTerm: "What are you taking next term?",
    yours: (term: string) => `Your ${term} timetable`,
    popular: "Popular courses",
    needed: "Next for your degree",
    degree: "Show courses for my degree",
    import: "Already have a timetable?",
    from: "Import it from uoZone or uEnroll",
    other: "Planning another term?",
  },
  fr: {
    title: (term) => `Quels cours suivrez-vous à la session ${term.toLowerCase()} ?`,
    noTerm: "Quels cours suivrez-vous à la prochaine session ?",
    yours: (term) => `Votre horaire, session ${term.toLowerCase()}`,
    popular: "Cours populaires",
    needed: "À suivre pour votre diplôme",
    degree: "Voir les cours de mon programme",
    import: "Vous avez déjà un horaire ?",
    from: "Importez-le d’uoZone ou d’uEnroll",
    other: "Une autre session ?",
  },
});

export function Home() {
  const t = useText(text);
  const navigate = useNavigate();
  const plan = usePlan();
  const language = useLanguage();
  const term = useTerm();
  const degree = usePlanner((s) => s.degree);
  const { list: suggested, forDegree } = useSuggestions();
  const now = { courses: plan.courses, colors: plan.colors, list: suggested, forDegree };
  // The page stays as it is while the timetable opens.
  const [left, setLeft] = useState<typeof now>();
  const { courses, colors, list, forDegree: isNeeded } = left ?? now;
  const failed = usePlanner((s) => s.status === "failed");
  // The week has the others.
  const placed = new Set(
    term && classSlots(term, plan.timetable, plan.snapshots).map(({ course }) => course),
  );
  const isPlaced = placed.size > 0;
  const unplaced = courses.filter((code) => !placed.has(code));
  useTitle("");
  if (failed && !term) return <Failed isPage />;
  const add = ({ code }: { code: string }) => {
    setLeft(now);
    void planner.add(code);
    void navigate({ to: "/schedule" });
  };
  return (
    <main className={css.start}>
      <h1>{term ? t.title(termName(language, term)) : t.noTerm}</h1>
      <CourseSearch large autoFocus={hasMouse} except={courses} onPick={add} />
      {courses.length > 0 && term && (
        <Link to="/schedule" className={css.yours}>
          <span className={css.head}>
            <b>{t.yours(termName(language, term))}</b>
            <Icon name="right" />
          </span>
          {isPlaced && <SmallWeek named className={css.week} />}
          {unplaced.length > 0 && (
            <span className={css.codes}>
              {unplaced.map((code) => (
                <i key={code} className={`color-${colors[code]}`}>
                  {code}
                </i>
              ))}
            </span>
          )}
        </Link>
      )}
      {list?.length !== 0 && (
        <section className={css.suggested}>
          <div className={css.head}>
            <h2>{isNeeded ? t.needed : t.popular}</h2>
            {!degree && (
              <Link to="/degree" className={css.degree}>
                <Icon name="degree" size={18} />
                {t.degree}
              </Link>
            )}
          </div>
          <ul>
            {list
              ? list.slice(0, SHOWN).map((course) => (
                  <li key={course.code}>
                    <button type="button" onClick={() => add(course)}>
                      <span className={css.code}>
                        <b className="grow">{course.code}</b>
                        <Icon name="plus" />
                      </span>
                      <span className={css.name}>{titleIn(language, course)}</span>
                      <span className={css.foot}>
                        <CourseFacts course={course} />
                        <CourseIcon course={course} />
                      </span>
                    </button>
                  </li>
                ))
              : Array.from({ length: SHOWN }, (_, i) => (
                  <li key={i}>
                    <Skeleton height="100%" />
                  </li>
                ))}
          </ul>
        </section>
      )}
      <p>
        {t.other}{" "}
        <span className={css.other}>
          {term ? <TermSelect quiet /> : <span className={css.term}>&nbsp;</span>}
        </span>
        <br />
        {school.has.imports && (
          <>
            {t.import}{" "}
            <button type="button" className={css.link} onClick={() => void openOverlay("import")}>
              {t.from}
            </button>
          </>
        )}
      </p>
    </main>
  );
}
