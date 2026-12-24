import { useKept } from "../../app/useKept.ts";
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
    title: "Évolution des notes",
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
      <h1>{t.title}</h1>
      {failed && <Failed retry={retry} />}
      {!failed && !value && (
        <>
          <div className={css.filters}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={72} />
            ))}
          </div>
          <GradeChart averages={undefined} />
        </>
      )}
      {value?.trends && <Explorer data={value.data} trends={value.trends} />}
    </Page>
  );
}

/** The filters, and the charts for what they choose. */
function Explorer({ data, trends }: { data: SchoolData; trends: TrendsFile }) {
  const t = useText(text);
  const language = useLanguage();
  const [chosen, setChosen] = useState("");
  const [chosenLevel, setLevel] = useState("");
  const [period, setPeriod] = useState<Period>("regular");
  const { value, failed, retry } = useLoaded(`grades ${chosen}`, async (d) => ({
    subject: chosen,
    grades: chosen ? await loadCourseGrades(d, chosen) : undefined,
  }));
  // The last subject stays until the next is there.
  const { subject = "", grades } = useKept(value) ?? {};

  const subjects = data.index.subjects
    .filter(({ code }) => subjectAverages(trends, code, "regular").length > 1)
    .toSorted((a, b) => nameIn(language, a).localeCompare(nameIn(language, b), language));
  const levels = [...new Set(grades?.map(({ course }) => levelOf(course)))].toSorted(
    (a, b) => a - b,
  );
  // The next subject may not have the level that was chosen.
  const level = levels.includes(Number(chosenLevel)) ? chosenLevel : "";
  const courses = grades?.filter(({ course }) => !level || levelOf(course) === Number(level));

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

  const ranked = ranking();
  // Only of the whole school can this be said.
  const jumped = !subject && period === "regular" && stayedUpSince2020(averages() ?? []);
  return (
    <>
      <div className={css.filters}>
        <Select
          label={t.subject}
          value={chosen}
          onChoose={(code) => {
            setChosen(code);
            setLevel("");
          }}
          options={[
            ["", t.allSubjects],
            ...subjects.map((s) => [s.code, `${s.code}, ${nameIn(language, s)}`] as const),
          ]}
        />
        <Select<Period>
          label={t.season}
          value={period}
          onChoose={setPeriod}
          options={[
            ["regular", t.regular],
            ...SEASONS.map((season) => [season, seasonName(language, season)] as const),
          ]}
        />
        <Select
          label={t.level}
          value={level}
          disabled={!subject}
          onChoose={setLevel}
          options={[
            ["", subject ? t.allLevels : t.subjectFirst],
            ...levels.map((n) => [String(n), String(n * 1000)] as const),
          ]}
        />
      </div>
      {failed ? (
        <Failed retry={retry} />
      ) : (
        <>
          <GradeChart averages={averages()} note={jumped ? t.jumped : undefined} />
          <Extremes {...ranked} />
          {ranked.highest.length > 0 && (
            <p className="mute small">
              {t.least(number(language, subject ? LEAST.course : LEAST.subject), subject !== "")}
            </p>
          )}
        </>
      )}
    </>
  );
}
