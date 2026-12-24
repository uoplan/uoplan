import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Failed } from "../../app/Failed.tsx";
import { termName, titleIn } from "../../app/format.ts";
import { openOverlay } from "../../app/overlay.ts";
import { school } from "../../app/data.ts";
import { useTitle } from "../../app/Page.tsx";
import { planner, usePlan, usePlanner, useTerm } from "../../app/planner.ts";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { SmallWeek } from "../../ui/SmallWeek.tsx";
import css from "./Home.module.css";
import { TermSelect } from "../timetable/TermSelect.tsx";

/** On a phone the keyboard would cover half of the page. */
const hasMouse = matchMedia("(hover: hover)").matches;

const text = defineText({
  en: {
    title: (term: string) => `What are you taking in ${term}?`,
    noTerm: "What are you taking next term?",
    yours: (term: string) => `Your ${term} timetable`,
    degree: "For my degree",
    import: "Already have a timetable?",
    from: "Import it from uoZone or uEnroll",
    other: "Planning another term?",
  },
  fr: {
    title: (term) => `Quels cours suivrez-vous à la session ${term.toLowerCase()} ?`,
    noTerm: "Quels cours suivrez-vous à la prochaine session ?",
    yours: (term) => `Votre horaire, session ${term.toLowerCase()}`,
    degree: "Pour mon programme",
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
  const { list: suggested } = useSuggestions();
  const now = { courses: plan.courses, colors: plan.colors, list: suggested };
  // The page stays as it is while the timetable opens.
  const [left, setLeft] = useState<typeof now>();
  const { courses, colors, list } = left ?? now;
  const failed = usePlanner((s) => s.status === "failed");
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
      <CourseSearch autoFocus={hasMouse} except={courses} onPick={add} />
      <div className={css.chips}>
        {list
          ? list.slice(0, degree ? 4 : 3).map((course) => (
              <Button
                key={course.code}
                icon="plus"
                title={titleIn(language, course)}
                onClick={() => add(course)}
              >
                {course.code}
              </Button>
            ))
          : Array.from({ length: degree ? 4 : 3 }, (_, i) => (
              <Skeleton key={i} width={122} height={44} />
            ))}
        {!degree && (
          <Link to="/degree" className={css.degree}>
            <Icon name="degree" size={18} />
            {t.degree}
          </Link>
        )}
      </div>
      {courses.length > 0 && term && (
        <Link to="/schedule" className={css.yours}>
          <span className="grow">
            <b>{t.yours(termName(language, term))}</b>
            <span className={css.codes}>
              {courses.map((code) => (
                <i key={code} className={`color-${colors[code]}`}>
                  {code}
                </i>
              ))}
            </span>
          </span>
          <SmallWeek className={css.week} />
        </Link>
      )}
      <p>
        {t.other} {term ? <TermSelect quiet /> : <span className={css.term}>&nbsp;</span>}
        <br />
        {school.has.imports && (
          <>
            {t.import}{" "}
            <button
              type="button"
              className={css.link}
              onClick={() => openOverlay({ show: "import" })}
            >
              {t.from}
            </button>
          </>
        )}
      </p>
    </main>
  );
}
