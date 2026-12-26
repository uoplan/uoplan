import type { SchoolData } from "@uoplan/data";
import type { ProfessorRow } from "@uoplan/data/schema";
import { slugify } from "@uoplan/data/words";
import { Link, Navigate, useParams } from "@tanstack/react-router";
import { school, useLoaded } from "../../app/data.ts";
import { Failed, NotFound } from "../../app/Failed.tsx";
import { letter, nameIn, number, rating } from "../../app/format.ts";
import { surveyAverage } from "../../app/marks.ts";
import { Page } from "../../app/Page.tsx";
import { findProfessor, professorSlug } from "../../app/professors.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { BackLink } from "../../ui/BackLink.tsx";
import { LinkButton } from "../../ui/Button.tsx";
import { PageHead } from "../../ui/PageHead.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { BesideTimetable } from "../courses/Chosen.tsx";
import { Evaluations } from "./Evaluations.tsx";
import css from "./Professor.module.css";
import { colleagues, loadTaught, subjectsOf } from "./taught.ts";
import type { Taught } from "./taught.ts";
import { TaughtCourses } from "./TaughtCourses.tsx";

const text = defineText({
  en: {
    title: "Professor",
    courses: "Courses",
    taught: "Courses taught",
    evaluations: "student evaluations",
    ratings: (count: string, one: boolean) => `RateMyProfessors, ${count} rating${one ? "" : "s"}`,
    average: "average grade",
    compare: "Compare with another professor",
    colleagues: "Others who teach these courses",
    none: "We have no courses on record for this professor.",
  },
  fr: {
    title: "Professeur",
    courses: "Cours",
    taught: "Cours donnés",
    evaluations: "évaluations des étudiants",
    ratings: (count, one) => `RateMyProfessors, ${count} évaluation${one ? "" : "s"}`,
    average: "note moyenne",
    compare: "Comparer à une autre personne",
    colleagues: "Autres personnes qui donnent ces cours",
    none: "Aucun cours n’est associé à cette personne dans nos données.",
  },
});

export function Professor() {
  const t = useText(text);
  const { slug } = useParams({ from: "/explore/professor/$slug" });
  const { value, failed, retry } = useLoaded(`professor ${slug}`, async (data) => {
    const { professors } = await data.professors();
    const at = findProfessor(professors, slug);
    if (at === undefined) return null;
    return { data, at, row: professors[at], colleagues: colleagues(professors, at) };
  });
  const taught = useLoaded(`taught ${value?.at}`, (data) =>
    value ? loadTaught(data, value.at, value.row[5]) : undefined,
  );

  if (failed || taught.failed) {
    return (
      <Page title={value?.row[0] ?? t.title}>
        <Failed retry={failed ? retry : taught.retry} />
      </Page>
    );
  }
  if (value === null) return <NotFound />;
  if (!value) {
    return (
      <Page title={t.title}>
        <BackLink to="/explore">{t.courses}</BackLink>
        <Skeleton width={320} height={36} />
        <Cards />
      </Page>
    );
  }
  const { row, data } = value;
  if (professorSlug(row) !== slug) {
    return <Navigate to="/explore/professor/$slug" params={{ slug: professorSlug(row) }} replace />;
  }
  // Their cards go side by side with the rest, as a row of their own would be mostly empty.
  const few = row[5].length <= 2;
  return (
    <Page title={row[0]}>
      <BackLink to="/explore">{t.courses}</BackLink>
      <PageHead
        title={row[0]}
        facts={<Facts data={data} row={row} taught={taught.value} />}
        action={
          <LinkButton
            to="/explore/compare/$what"
            params={{ what: "professors" }}
            search={{ ids: professorSlug(row) }}
          >
            {t.compare}
          </LinkButton>
        }
      />
      <BesideTimetable>
        {row[5].length === 0 && <p className="mute">{t.none}</p>}
        {row[5].length > 0 && !taught.value && (
          <section className="stack">
            {!few && <h2>{t.taught}</h2>}
            <Cards count={Math.min(row[5].length, 3)} />
          </section>
        )}
        {taught.value && (
          <div className={few ? css.few : css.sections}>
            <TaughtCourses taught={taught.value} few={few} />
            <Evaluations surveys={taught.value.surveys} />
            {value.colleagues.length > 0 && (
              <section className="card stack">
                <h2>{t.colleagues}</h2>
                <div className="row">
                  {value.colleagues.map((other) => (
                    <LinkButton
                      key={professorSlug(other)}
                      to="/explore/professor/$slug"
                      params={{ slug: professorSlug(other) }}
                    >
                      {other[0]}
                    </LinkButton>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </BesideTimetable>
    </Page>
  );
}

const Cards = ({ count = 3 }: { count?: number }) => (
  <div className={css.grid}>
    {Array.from({ length: count }, (_, i) => (
      <Skeleton key={i} height={school.has.grades ? 206 : 84} />
    ))}
  </div>
);

interface FactsProps {
  data: SchoolData;
  row: ProfessorRow;
  taught: Taught | undefined;
}

/** "Computer Science   4.2 / 5 student evaluations" */
function Facts({ data, row, taught }: FactsProps) {
  const t = useText(text);
  const language = useLanguage();
  const [, rated, ratings, average, , codes, , profiles] = row;
  const evaluated = taught ? surveyAverage(taught.surveys) : 0;
  const outOfFive = (tenths: number) => <b>{rating(language, tenths)} / 5</b>;
  const reviews = t.ratings(
    number(language, ratings),
    plural(language, ratings, "one", "many") === "one",
  );
  return (
    <>
      {subjectsOf(codes)
        .slice(0, 2)
        .flatMap((code) => data.subjects.get(code) ?? [])
        .map((subject) => (
          <li key={subject.code}>
            <Link to="/explore/discipline/$subject" params={{ subject: slugify(subject.code) }}>
              {nameIn(language, subject)}
            </Link>
          </li>
        ))}
      {average > 0 && (
        <li>
          <b>{letter(average)}</b> {t.average}
        </li>
      )}
      {rated > 0 && (
        <li>
          {outOfFive(rated)}{" "}
          {profiles?.[0] ? (
            <a href={`https://www.ratemyprofessors.com/professor/${profiles[0]}`}>{reviews}</a>
          ) : (
            reviews
          )}
        </li>
      )}
      {evaluated > 0 && (
        <li>
          {outOfFive(Math.round(evaluated / 10))} {t.evaluations}
        </li>
      )}
    </>
  );
}
