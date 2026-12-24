import { Link, useParams } from "@tanstack/react-router";
import { normalizeCode } from "@uoplan/data";
import type { Course } from "@uoplan/data";
import { courseSlug, slugify } from "@uoplan/data/words";
import { CourseText } from "../../app/CourseText.tsx";
import { school, useData, useLoaded } from "../../app/data.ts";
import { Failed, NotFound } from "../../app/Failed.tsx";
import { nameIn, number, termName } from "../../app/format.ts";
import { Page } from "../../app/Page.tsx";
import { listOf } from "../../app/patterns.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { AddCourseLarge } from "../../ui/AddCourse.tsx";
import { BackLink } from "../../ui/BackLink.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { Surveys } from "../../ui/Surveys.tsx";
import { BeforeCard } from "./BeforeCard.tsx";
import css from "./CoursePage.module.css";
import { GradesCard } from "./GradesCard.tsx";
import { SectionsCard } from "./SectionsCard.tsx";
import { TaughtBy } from "./TaughtBy.tsx";

const text = defineText({
  en: {
    courses: "Courses",
    credit: "credit",
    credits: "credits",
    offered: (terms: string) => `offered in ${terms}`,
    away: "not offered right now",
    retired: "no longer offered",
    compare: "Compare with another course",
    official: (name: string) => `See it on the ${name} site`,
  },
  fr: {
    courses: "Cours",
    credit: "crédit",
    credits: "crédits",
    offered: (terms) => `offert à la session ${terms.toLowerCase()}`,
    away: "non offert pour le moment",
    retired: "n’est plus offert",
    compare: "Comparer avec un autre cours",
    official: (name) => `Voir sur le site de ${name}`,
  },
});

export function CoursePage() {
  const code = normalizeCode(useParams({ from: "/explore/course/$course" }).course);
  const {
    value: course,
    failed,
    retry,
  } = useLoaded(code, async (data) => (await data.anyCourse(code)) ?? null);
  if (failed) return <Failed retry={retry} />;
  if (course === null) return <NotFound />;
  // The code of the address is right nearly always, so it can already be shown.
  if (!course) return <Loading code={code} />;
  return <Loaded key={course.code} course={course} />;
}

function Loading({ code }: { code: string }) {
  const t = useText(text);
  return (
    <Page title={code}>
      <BackLink to="/explore">{t.courses}</BackLink>
      <h1 className={css.title}>{code}</h1>
      <Skeleton width={480} height={96} />
      <Skeleton height={420} />
    </Page>
  );
}

function Loaded({ course }: { course: Course }) {
  const t = useText(text);
  const { value, failed, retry } = useLoaded(course.code, (data) => data.detail(course.code));
  const detail = value?.detail;
  return (
    <Page title={`${course.code}: ${course.title}`}>
      <BackLink to="/explore">{t.courses}</BackLink>
      <div className={css.head}>
        <div className={css.about}>
          <h1 className={css.title}>
            {course.code}
            <span className="wide-only">: </span>
            <span>{course.title}</span>
          </h1>
          <Facts course={course} />
          {detail?.description && (
            <p className={css.description}>
              <CourseText>{detail.description}</CourseText>
            </p>
          )}
          {!detail && !failed && <Skeleton width={560} height={72} />}
          <div className={css.links}>
            <Link
              to="/explore/compare/$what"
              params={{ what: "courses" }}
              search={{ ids: courseSlug(course.code) }}
            >
              {t.compare}
            </Link>
            <a href={school.courseUrl(course.code)} target="_blank" rel="noreferrer">
              {t.official(school.shortName)}
            </a>
          </div>
        </div>
        {!course.retired && <AddCourseLarge course={course} />}
      </div>
      {failed && <Failed retry={retry} />}
      <div className={css.columns}>
        <div>
          {value ? (
            <GradesCard course={course} rows={value.detail.grades} surveys={value.detail.surveys} />
          ) : (
            course.average > 0 && !failed && <Skeleton height={376} />
          )}
          {course.terms.length > 0 && <SectionsCard course={course} />}
          {value && <TaughtBy rows={value.detail.grades} people={value.people} />}
        </div>
        <div>
          <BeforeCard course={course} wording={detail?.requires} precludes={detail?.precludes} />
          {detail?.surveys && <Surveys rows={detail.surveys} />}
        </div>
      </div>
    </Page>
  );
}

/** "3 credits, Faculty of Engineering, offered in Fall 2026 and Winter 2027" */
function Facts({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const subject = data?.subjects.get(course.subject);
  const faculty =
    data && typeof subject?.faculty === "number" && data.index.faculties[subject.faculty];
  const terms = course.terms.flatMap((id) => data?.term(id) ?? []);
  const { credits } = course;
  return (
    <p className="mute">
      {credits > 0 &&
        `${number(language, credits, 2)} ${plural(language, credits, t.credit, t.credits)}, `}
      {subject && (
        <>
          <Link to="/explore/discipline/$subject" params={{ subject: slugify(subject.code) }}>
            {nameIn(language, subject)}
          </Link>
          {", "}
        </>
      )}
      {faculty && (
        <>
          <Link to="/explore/faculty/$faculty" params={{ faculty: faculty.slug }}>
            {nameIn(language, faculty)}
          </Link>
          {", "}
        </>
      )}
      {course.retired
        ? t.retired
        : terms.length > 0
          ? t.offered(
              listOf(
                language,
                terms.map((term) => termName(language, term)),
              ),
            )
          : t.away}
    </p>
  );
}
