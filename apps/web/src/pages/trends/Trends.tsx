import type { SchoolData } from "@uoplan/data";
import type { TrendsFile } from "@uoplan/data/schema";
import { courseSlug, slugify } from "@uoplan/data/words";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { levelOf } from "../../app/courses.ts";
import { school, useLoaded } from "../../app/data.ts";
import { Failed } from "../../app/Failed.tsx";
import { nameIn, number, seasonName } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { BackLink } from "../../ui/BackLink.tsx";
import { LinkButton } from "../../ui/Button.tsx";
import { Select } from "../../ui/Select.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import {
  courseAverages,
  extremes,
  loadCourseGrades,
  rankCourses,
  rankSubjects,
  schoolAverages,
  stayedUpSince2020,
  subjectAverages,
} from "./averages.ts";
import type { Period } from "./averages.ts";
import { Extremes } from "./Extremes.tsx";
import { GradeChart } from "./GradeChart.tsx";
import css from "./Trends.module.css";

const text = defineText({
  en: {
    title: "Grade trends",
    jumped: "Grades jumped in 2020 and never fully came back down",
    courses: "Courses",
    subject: "Subject",
    allSubjects: "All subjects",
    level: "Level",
    allLevels: "All levels",
    subjectFirst: "Choose a subject first",
    season: "Season",
    regular: "Fall and winter",
    none: (name: string) =>
      `${name} does not publish its grades, so there are no trends to show. You can still look through its courses.`,
    browse: "Browse courses",
    least: (count: string, courses: boolean) =>
      `Only ${courses ? "courses" : "subjects"} with at least ${count} grades are ranked.`,
  },
  fr: {
    title: "Tendances des notes",
    jumped: "Les notes ont bondi en 2020 et ne sont jamais tout à fait redescendues",
    courses: "Cours",
    subject: "Matière",
    allSubjects: "Toutes les matières",
    level: "Niveau",
    allLevels: "Tous les niveaux",
    subjectFirst: "Choisir d’abord une matière",
    season: "Saison",
    regular: "Automne et hiver",
    none: (name) =>
      `${name} ne publie pas ses notes : il n’y a donc pas de tendances à afficher. Vous pouvez tout de même parcourir ses cours.`,
    browse: "Parcourir les cours",
    least: (count, courses) =>
      `Seul${courses ? "s les cours" : "es les matières"} comptant au moins ${count} notes sont classé${courses ? "s" : "es"}.`,
  },
});

/** Grades a subject or course needs to be ranked. */
const LEAST = { subject: 1000, course: 50 };

const SEASONS = ["fall", "winter", "summer"] as const;

export function Trends() {
  const t = useText(text);
  const { value, failed, retry } = useLoaded("trends", async (data) => ({
    data,
    trends: await data.trends(),
  }));
  const jumped = value?.trends && stayedUpSince2020(schoolAverages(value.trends, "regular"));
  const title = jumped ? t.jumped : t.title;
  if (!school.has.grades) {
    return (
      <Page title={t.title} narrow>
        <h1>{t.title}</h1>
        <p>{t.none(school.shortName)}</p>
        <div>
          <LinkButton to="/explore" look="primary">
            {t.browse}
          </LinkButton>
        </div>
      </Page>
    );
  }
  return (
    <Page title={t.title}>
      <BackLink to="/explore">{t.courses}</BackLink>
      {value || failed ? (
        <h1 className={css.headline}>{title}</h1>
      ) : (
        <Skeleton width={480} height={78} />
      )}
      {failed && <Failed retry={retry} />}
      {!failed && !value && <GradeChart averages={undefined} />}
      {value?.trends && <Explorer data={value.data} trends={value.trends} />}
    </Page>
  );
}

/** The filters, and the charts for what they choose. */
function Explorer({ data, trends }: { data: SchoolData; trends: TrendsFile }) {
  const t = useText(text);
  const language = useLanguage();
  const [subject, setSubject] = useState("");
  const [level, setLevel] = useState("");
  const [period, setPeriod] = useState<Period>("regular");
  const grades = useLoaded(`grades ${subject}`, (d) =>
    subject ? loadCourseGrades(d, subject) : undefined,
  );

  const subjects = data.index.subjects
    .filter(({ code }) => subjectAverages(trends, code, "regular").length > 1)
    .toSorted((a, b) => nameIn(language, a).localeCompare(nameIn(language, b), language));
  const levels = [...new Set(grades.value?.map(({ course }) => levelOf(course)))].toSorted(
    (a, b) => a - b,
  );
  const courses = grades.value?.filter(({ course }) => !level || levelOf(course) === Number(level));

  const averages = () => {
    if (!subject) return schoolAverages(trends, period);
    if (!level) return subjectAverages(trends, subject, period);
    return courses && courseAverages(courses, period);
  };
  const ranking = () => {
    if (subject) {
      const { highest, lowest } = extremes(rankCourses(courses ?? [], period), LEAST.course);
      const bar = ({ of, average }: (typeof highest)[number]) => ({
        key: of.code,
        average,
        name: (
          <Link to="/explore/course/$course" params={{ course: courseSlug(of.code) }}>
            <b>{of.code}</b> {of.title}
          </Link>
        ),
      });
      return { highest: highest.map(bar), lowest: lowest.map(bar) };
    }
    const known = rankSubjects(trends, period).filter(({ of }) => data.subjects.has(of));
    const { highest, lowest } = extremes(known, LEAST.subject);
    const bar = ({ of, average }: (typeof highest)[number]) => {
      const found = data.subjects.get(of);
      return {
        key: of,
        average,
        name: (
          <Link to="/explore/discipline/$subject" params={{ subject: slugify(of) }}>
            {found ? nameIn(language, found) : of}
          </Link>
        ),
      };
    };
    return { highest: highest.map(bar), lowest: lowest.map(bar) };
  };

  return (
    <>
      <div className={css.filters}>
        <Select
          label={t.subject}
          value={subject}
          onChoose={(code) => {
            setSubject(code);
            setLevel("");
          }}
        >
          <option value="">{t.allSubjects}</option>
          {subjects.map((s) => (
            <option key={s.code} value={s.code}>
              {nameIn(language, s)} ({s.code})
            </option>
          ))}
        </Select>
        <Select label={t.season} value={period} onChoose={(chosen) => setPeriod(chosen as Period)}>
          <option value="regular">{t.regular}</option>
          {SEASONS.map((season) => (
            <option key={season} value={season}>
              {seasonName(language, season)}
            </option>
          ))}
        </Select>
        <Select label={t.level} value={level} disabled={!subject} onChoose={setLevel}>
          <option value="">{subject ? t.allLevels : t.subjectFirst}</option>
          {levels.map((n) => (
            <option key={n} value={n}>
              {n * 1000}
            </option>
          ))}
        </Select>
      </div>
      {grades.failed ? (
        <Failed retry={grades.retry} />
      ) : (
        <>
          <GradeChart averages={averages()} />
          <Extremes {...ranking()} loading={subject !== "" && !grades.value} />
          <p className="mute small">
            {t.least(number(language, subject ? LEAST.course : LEAST.subject), subject !== "")}
          </p>
        </>
      )}
    </>
  );
}
