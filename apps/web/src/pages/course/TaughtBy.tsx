import { Link } from "@tanstack/react-router";
import type { GradeRow, People } from "@uoplan/data/schema";
import { letter, number, rating, termName } from "../../app/format.ts";
import { addCounts, averageOf, studentsIn } from "../../app/marks.ts";
import { pastTerm } from "../../app/pastTerm.ts";
import { personSlug } from "../../app/professors.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { ShowMore } from "../../ui/ShowMore.tsx";
import css from "./Rows.module.css";

const text = defineText({
  en: {
    title: "Who has taught it",
    last: (term: string) => `Last in ${term}`,
    student: "student",
    students: "students",
    average: "Average",
    rating: "RateMyProfessors",
  },
  fr: {
    title: "Qui l’a donné",
    last: (term) => `Dernière fois : ${term.toLowerCase()}`,
    student: "étudiant",
    students: "étudiants",
    average: "Moyenne",
    rating: "RateMyProfessors",
  },
});

/** Professors of past terms with the grades their students got, latest first. */
export function TaughtBy({ rows = [], people }: { rows?: readonly GradeRow[]; people: People }) {
  const t = useText(text);
  const language = useLanguage();
  const list = [...new Set(rows.flatMap((row) => row[1]))]
    .filter((ref) => people[ref])
    .map((ref) => {
      const theirs = rows.filter((row) => row[1].includes(ref));
      const last = theirs.reduce((latest, [term]) => (term > latest ? term : latest), "");
      return { ref, last, counts: addCounts(theirs.map((row) => row[2])) };
    })
    .sort((a, b) =>
      a.last === b.last ? studentsIn(b.counts) - studentsIn(a.counts) : a.last < b.last ? 1 : -1,
    );
  if (list.length === 0) return null;
  return (
    <section className="card stack">
      <h2>{t.title}</h2>
      <ShowMore total={list.length} step={6}>
        {(shown) => (
          <ul className={css.rows}>
            {list.slice(0, shown).map(({ ref, last, counts }) => {
              const [name, stars] = people[ref];
              const students = studentsIn(counts);
              return (
                <li key={ref}>
                  <div className={css.who}>
                    <Link to="/explore/professor/$slug" params={{ slug: personSlug(people[ref]) }}>
                      {name}
                    </Link>
                    <p>
                      {t.last(termName(language, pastTerm(last)))}
                      {students > 0 &&
                        `, ${number(language, students)} ${plural(language, students, t.student, t.students)}`}
                    </p>
                  </div>
                  <dl className={css.marks}>
                    <div>
                      <dt>{t.average}</dt>
                      <dd>{students > 0 && letter(averageOf(counts))}</dd>
                    </div>
                    <div>
                      <dt>{t.rating}</dt>
                      <dd>{stars ? `${rating(language, stars)} / 5` : ""}</dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </ShowMore>
    </section>
  );
}
