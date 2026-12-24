import { Link } from "@tanstack/react-router";
import type { Course, SchoolData } from "@uoplan/data";
import { fold, slugify } from "@uoplan/data/words";
import { useState } from "react";
import { levelOf } from "../../app/courses.ts";
import { useData } from "../../app/data.ts";
import { letter, nameIn, number, rating, termName } from "../../app/format.ts";
import { weighted } from "../../app/marks.ts";
import { useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import type { Language } from "../../app/text.ts";
import { Bar } from "../../ui/Bar.tsx";
import { Combobox } from "../../ui/Combobox.tsx";
import css from "./Compare.module.css";
import { Comparison } from "./Comparison.tsx";
import type { KindProps } from "./Comparison.tsx";

const text = defineText({
  en: {
    average: "Average grade",
    rating: "Student rating",
    subjects: "Subjects",
    courses: "Courses",
    offered: (term: string) => `Offered in ${term}`,
    students: "Students graded",
    byLevel: "Average grade by level",
    level: (level: number) => `${level}000 level`,
    add: { disciplines: "Compare another subject", faculties: "Compare another faculty" },
    first: { disciplines: "Choose a subject", faculties: "Choose a faculty" },
    none: "Nothing matches",
  },
  fr: {
    average: "Note moyenne",
    rating: "Avis des étudiants",
    subjects: "Matières",
    courses: "Cours",
    offered: (term) => `Offerts, ${term.toLowerCase()}`,
    students: "Étudiants notés",
    byLevel: "Note moyenne par niveau",
    level: (level) => `Niveau ${level}000`,
    add: { disciplines: "Comparer une autre matière", faculties: "Comparer une autre faculté" },
    first: { disciplines: "Choisir une matière", faculties: "Choisir une faculté" },
    none: "Aucun résultat",
  },
});

type Kind = "disciplines" | "faculties";

interface Group {
  slug: string;
  name: string;
  /** Before the name, for a subject. */
  code?: string;
  /** Codes of its subjects. */
  subjects: string[];
}

function groupsOf(data: SchoolData, kind: Kind, language: Language): Group[] {
  const { subjects, faculties } = data.index;
  const groups =
    kind === "disciplines"
      ? subjects.map((s) => ({
          slug: slugify(s.code),
          name: nameIn(language, s),
          code: s.code,
          subjects: s.courses.length > 0 ? [s.code] : [],
        }))
      : faculties.map((faculty, i) => ({
          slug: faculty.slug,
          name: nameIn(language, faculty),
          subjects: subjects.filter((s) => s.faculty === i).map((s) => s.code),
        }));
  return groups.filter((group) => group.subjects.length > 0);
}

const averageIn = (courses: readonly Course[]) =>
  weighted(courses.map((c) => [c.average, c.students]));

export function Subjects({ ids, onChange, kind }: KindProps & { kind: Kind }) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const data = useData();
  const [query, setQuery] = useState("");
  const groups = data && groupsOf(data, kind, language);
  const list = ids.flatMap((id) => {
    const group = groups?.find((g) => g.slug === slugify(id));
    if (!data || !group) return [];
    const courses = [...data.courses.values()].filter((c) => group.subjects.includes(c.subject));
    // Codes keep the columns narrow; faculties have none.
    return [
      {
        ...group,
        id,
        courses,
        average: averageIn(courses),
        counts: [],
        name: group.code ?? group.name,
      },
    ];
  });
  const terms = fold(query.trim()).split(/\s+/);
  const options = (groups ?? []).filter(
    ({ slug, name, code = "" }) =>
      !list.some((g) => g.slug === slug) &&
      terms.every((word) =>
        fold(`${code} ${name}`)
          .split(/\s+/)
          .some((w) => w.startsWith(word)),
      ),
  );
  return (
    <Comparison
      what={kind}
      ids={ids}
      onChange={onChange}
      loaded={{ value: data && list, failed: false, retry: () => {} }}
      titleOf={(group) =>
        kind === "disciplines" ? (
          <>
            <Link to="/explore/discipline/$subject" params={{ subject: group.slug }}>
              {group.name}
            </Link>
            <span>{groups?.find((g) => g.slug === group.slug)?.name}</span>
          </>
        ) : (
          <Link to="/explore/faculty/$faculty" params={{ faculty: group.slug }}>
            {group.name}
          </Link>
        )
      }
      rows={[
        [t.average, list.map((g) => g.average > 0 && letter(g.average))],
        [
          t.rating,
          list.map((g) => {
            const survey = weighted(
              g.courses.map((c) => [c.survey, c.survey > 0 ? c.students : 0]),
            );
            return survey > 0 && `${rating(language, Math.round(survey / 10))} / 5`;
          }),
        ],
        [t.subjects, kind === "faculties" ? list.map((g) => g.subjects.length) : []],
        [t.courses, list.map((g) => number(language, g.courses.length))],
        [
          t.offered(term ? termName(language, term) : ""),
          list.map((g) =>
            number(language, g.courses.filter((c) => term && c.terms.includes(term.id)).length),
          ),
        ],
        [
          t.students,
          list.map((g) => {
            const students = g.courses.reduce((sum, c) => sum + c.students, 0);
            return students > 0 && number(language, students);
          }),
        ],
      ]}
      chart={<Levels groups={list} />}
      picker={
        <Combobox
          placeholder={(ids.length > 0 ? t.add : t.first)[kind]}
          query={query}
          onQuery={setQuery}
          openAtOnce
          options={options.map(({ slug, name, code }) => ({
            key: slug,
            title: code ?? name,
            sub: code && name,
          }))}
          empty={t.none}
          onPick={(slug) => onChange([...ids, slug])}
        />
      }
    />
  );
}

interface LevelsProps {
  groups: readonly { id: string; name: string; courses: Course[] }[];
}

/** First-year courses are marked differently from fourth-year ones, so compare level by level. */
function Levels({ groups }: LevelsProps) {
  const t = useText(text);
  const levels = [1, 2, 3, 4]
    .map((level) => ({
      level,
      bars: groups
        .map(({ id, name, courses }) => ({
          id,
          name,
          average: averageIn(courses.filter((c) => levelOf(c) === level)),
        }))
        .filter(({ average }) => average > 0),
    }))
    .filter(({ bars }) => bars.length > 0);
  if (levels.length === 0) return null;
  return (
    <section className={`card ${css.chart}`}>
      <h2>{t.byLevel}</h2>
      <div className={css.levels}>
        {levels.map(({ level, bars }) => (
          <section key={level} className="stack">
            <h3>{t.level(level)}</h3>
            {bars.map(({ id, name, average }) => (
              <Bar key={id} label={name} value={letter(average)} share={average / 1000} />
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
