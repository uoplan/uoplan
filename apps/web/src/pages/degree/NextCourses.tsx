import { termName, titleIn } from "../../app/format.ts";
import { useTerm } from "../../app/planner.ts";
import { addSuggested, useSuggestions } from "../../app/suggestions.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./NextCourses.module.css";

const text = defineText({
  en: {
    title: (term: string) => `Take next in ${term}`,
    none: (term: string) => `No other course your degree asks for fits in ${term}.`,
    electives: "Only electives are left. Any course that interests you may count.",
    add: (code: string) => `Add ${code}`,
  },
  fr: {
    title: (term) => `À suivre à la session ${term.toLowerCase()}`,
    none: (term) =>
      `Aucun autre cours exigé par votre diplôme n’entre dans la session ${term.toLowerCase()}.`,
    electives: "Il ne reste que des cours au choix. Tout cours qui vous intéresse peut compter.",
    add: (code) => `Ajouter ${code}`,
  },
});

export function NextCourses({ onlyElectives }: { onlyElectives: boolean }) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const { list, forDegree } = useSuggestions();
  if (!term) return null;
  const name = termName(language, term);
  const isEmpty = list && (!forDegree || list.length === 0);
  return (
    <section className={`card stack ${css.next}`}>
      <h2>{t.title(name)}</h2>
      {isEmpty ? (
        <p className="mute">{onlyElectives ? t.electives : t.none(name)}</p>
      ) : (
        <ul>
          {list?.map((course) => (
            <li key={course.code}>
              <button
                type="button"
                aria-label={t.add(course.code)}
                onClick={() => addSuggested(course)}
              >
                <span className="grow">
                  <b>{course.code}</b>
                  <span>{titleIn(language, course)}</span>
                </span>
                <Icon name="plus" />
              </button>
            </li>
          )) ?? [0, 1, 2, 3].map((i) => <Skeleton key={i} height={57} />)}
        </ul>
      )}
    </section>
  );
}
