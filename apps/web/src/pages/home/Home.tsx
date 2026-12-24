import { Link, useNavigate } from "@tanstack/react-router";
import { Failed } from "../../app/Failed.tsx";
import { termName } from "../../app/format.ts";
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
import css from "./Home.module.css";
import { TermSelect } from "../timetable/TermSelect.tsx";

/** On a phone the keyboard would cover half of the page. */
const hasMouse = matchMedia("(hover: hover)").matches;

const text = defineText({
  en: {
    title: (term: string) => `What are you taking in ${term}?`,
    noTerm: "What are you taking next term?",
    yours: (term: string) => `Your ${term} timetable`,
    degree: "Not sure yet? Set your degree",
    degreeSub: "We’ll suggest courses you still need",
    import: "Already have a timetable?",
    from: "Import it from uoZone or uEnroll",
    other: "Planning another term?",
  },
  fr: {
    title: (term) => `Quels cours suivrez-vous à la session ${term.toLowerCase()} ?`,
    noTerm: "Quels cours suivrez-vous à la prochaine session ?",
    yours: (term) => `Votre horaire, session ${term.toLowerCase()}`,
    degree: "Pas encore sûr ? Choisissez votre programme",
    degreeSub: "Nous suggérerons les cours qu’il vous reste",
    import: "Vous avez déjà un horaire ?",
    from: "Importez-le d’uoZone ou d’uEnroll",
    other: "Une autre session ?",
  },
});

export function Home() {
  const t = useText(text);
  const navigate = useNavigate();
  const { courses, colors } = usePlan();
  const language = useLanguage();
  const term = useTerm();
  const degree = usePlanner((s) => s.degree);
  const { list } = useSuggestions();
  const failed = usePlanner((s) => s.status === "failed");
  useTitle("");
  if (failed && !term) return <Failed isPage />;
  const add = ({ code }: { code: string }) => {
    void planner.add(code);
    void navigate({ to: "/schedule" });
  };
  return (
    <main className={css.start} data-fits>
      <h1>{term ? t.title(termName(language, term)) : t.noTerm}</h1>
      <CourseSearch autoFocus={hasMouse} except={courses} onPick={add} />
      <div className={css.chips}>
        {list
          ? list.slice(0, 4).map((course) => (
              <Button
                key={course.code}
                icon="plus"
                title={course.title}
                onClick={() => add(course)}
              >
                {course.code}
              </Button>
            ))
          : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} width={122} height={44} />)}
      </div>
      {courses.length > 0 && term && (
        <Link to="/schedule" className={css.card}>
          <Icon name="calendar" size={22} />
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
          <Icon name="right" size={16} />
        </Link>
      )}
      {!degree && (
        <Link to="/degree" className={css.card}>
          <Icon name="degree" size={22} />
          <span className="grow">
            <b>{t.degree}</b>
            <span>{t.degreeSub}</span>
          </span>
          <Icon name="right" size={16} />
        </Link>
      )}
      <p>
        {term && (
          <>
            {t.other} <TermSelect quiet />
            <br />
          </>
        )}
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
