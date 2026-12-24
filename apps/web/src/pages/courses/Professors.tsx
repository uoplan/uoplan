import { Link } from "@tanstack/react-router";
import type { ProfessorRow } from "@uoplan/data/schema";
import { school, useLoaded } from "../../app/data.ts";
import { letter, rating } from "../../app/format.ts";
import { professorSlug, searchProfessors } from "../../app/professors.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { Marks } from "./CourseRow.tsx";
import css from "./CourseRow.module.css";

const text = defineText({
  en: {
    title: "Professors",
    teaches: (courses: string) => `Teaches ${courses}`,
    average: "Average",
    rating: "Rating",
  },
  fr: {
    title: "Professeurs",
    teaches: (courses) => `Enseigne ${courses}`,
    average: "Moyenne",
    rating: "Évaluation",
  },
});

/** Whether someone could be typing a name. "CSI 2110" is not one. */
export const mayBeName = (typed: string): boolean => typed.length >= 3 && !/\d/.test(typed);

/** `undefined` while loading, and the list stays empty when it cannot load. */
export function useProfessors(typed: string): ProfessorRow[] | undefined {
  const isName = mayBeName(typed);
  const { value, failed } = useLoaded(isName ? "professors" : "", async (data) =>
    isName ? (await data.professors()).professors : [],
  );
  return value ? searchProfessors(value, typed) : failed ? [] : undefined;
}

export function Professors({ list }: { list: readonly ProfessorRow[] }) {
  const t = useText(text);
  const language = useLanguage();
  if (list.length === 0) return null;
  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <ShowMore total={list.length} step={4}>
        {(shown) => (
          <ul className={`card ${css.list}`}>
            {list.slice(0, shown).map((row) => {
              const [name, stars, , average, , courses] = row;
              const slug = professorSlug(row);
              return (
                <li key={slug} className={css.row}>
                  <Link to="/explore/professor/$slug" params={{ slug }} className={css.link}>
                    <b>{name}</b>
                    {courses.length > 0 && <span>{t.teaches(courses.slice(0, 3).join(", "))}</span>}
                  </Link>
                  <Marks
                    items={[
                      ...(school.has.grades
                        ? [[t.average, average > 0 && letter(average)] as [string, string | false]]
                        : []),
                      [t.rating, stars > 0 && `${rating(language, stars)} / 5`],
                    ]}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </ShowMore>
    </section>
  );
}
