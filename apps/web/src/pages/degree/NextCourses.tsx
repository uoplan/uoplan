import type { Course } from "@uoplan/data";
import { termName } from "../../app/format.ts";
import { say } from "../../app/overlay.ts";
import { planner, useTerm } from "../../app/planner.ts";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./NextCourses.module.css";

const text = defineText({
  en: {
    title: "Courses to take next",
    why: (term: string) => `You can take these in ${term}, and they count toward your degree.`,
    none: (term: string) => `No other course your degree asks for fits in ${term}.`,
    add: (code: string) => `Add ${code}`,
    added: (code: string, term: string) => `${code} added to ${term}`,
  },
  fr: {
    title: "Cours à suivre ensuite",
    why: (term) =>
      `Vous pouvez suivre ces cours à la session ${term.toLowerCase()}, et ils comptent pour votre diplôme.`,
    none: (term) =>
      `Aucun autre cours exigé par votre diplôme n’entre dans la session ${term.toLowerCase()}.`,
    add: (code) => `Ajouter ${code}`,
    added: (code, term) => `${code} ajouté à la session ${term.toLowerCase()}`,
  },
});

export function NextCourses() {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const { list, forDegree } = useSuggestions();
  if (!term) return null;
  const name = termName(language, term);
  const add = async ({ code }: Course) => {
    await planner.add(code);
    say(t.added(code, name));
  };
  const isEmpty = list && (!forDegree || list.length === 0);
  return (
    <section className={`card stack ${css.next}`}>
      <h2>{t.title}</h2>
      <p className="mute">{isEmpty ? t.none(name) : t.why(name)}</p>
      {!isEmpty && (
        <ul>
          {list?.map((course) => (
            <li key={course.code}>
              <button
                type="button"
                aria-label={t.add(course.code)}
                onClick={() => void add(course)}
              >
                <span className="grow">
                  <b>{course.code}</b>
                  <span>{course.title}</span>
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
