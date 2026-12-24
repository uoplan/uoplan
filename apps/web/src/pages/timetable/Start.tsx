import { Failed } from "../../app/Failed.tsx";
import { termName } from "../../app/format.ts";
import { openOverlay } from "../../app/overlay.ts";
import { school } from "../../app/data.ts";
import { planner, usePlanner, useTerm } from "../../app/planner.ts";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./Start.module.css";
import { TermSelect } from "./TermSelect.tsx";

/** On a phone the keyboard would cover half of the page. */
const hasMouse = matchMedia("(hover: hover)").matches;

const text = defineText({
  en: {
    title: (term: string) => `What are you taking in ${term}?`,
    noTerm: "What are you taking next term?",
    degree: "Not sure yet? Set your degree",
    degreeSub: "We’ll suggest courses you still need",
    import: "Already have a timetable?",
    from: "Import it from uoZone or uEnroll",
    other: "Planning another term?",
  },
  fr: {
    title: (term) => `Quels cours suivrez-vous à la session ${term.toLowerCase()} ?`,
    noTerm: "Quels cours suivrez-vous à la prochaine session ?",
    degree: "Pas encore sûr ? Choisissez votre programme",
    degreeSub: "Nous suggérerons les cours qu’il vous reste",
    import: "Vous avez déjà un horaire ?",
    from: "Importez-le d’uoZone ou d’uEnroll",
    other: "Une autre session ?",
  },
});

/** The timetable page before the first course. */
export function Start() {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const degree = usePlanner((s) => s.degree);
  const { list } = useSuggestions();
  const failed = usePlanner((s) => s.status === "failed");
  if (failed && !term) {
    return (
      <main className={css.start}>
        <Failed />
      </main>
    );
  }
  return (
    <main className={css.start}>
      <h1>{term ? t.title(termName(language, term)) : t.noTerm}</h1>
      <CourseSearch autoFocus={hasMouse} onPick={(c) => void planner.add(c.code)} />
      <div className={css.chips}>
        {list
          ? list.slice(0, 4).map(({ code, title }) => (
              <Button key={code} icon="plus" title={title} onClick={() => void planner.add(code)}>
                {code}
              </Button>
            ))
          : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} width={122} height={44} />)}
      </div>
      {!degree && (
        <button
          type="button"
          className={css.degree}
          onClick={() => openOverlay({ show: "degree" })}
        >
          <Icon name="degree" size={22} />
          <span className="grow">
            <b>{t.degree}</b>
            <span>{t.degreeSub}</span>
          </span>
          <Icon name="right" size={16} />
        </button>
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
