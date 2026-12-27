import { Link, useParams } from "@tanstack/react-router";
import { normalizeCode } from "@uoplan/data";
import type { Course } from "@uoplan/data";
import { courseSlug, slugify } from "@uoplan/data/words";
import { school, useData, useLoaded } from "../../app/data.ts";
import { Failed, NotFound } from "../../app/Failed.tsx";
import { nameIn, number, termName, titleIn } from "../../app/format.ts";
import { together } from "../../app/motion.ts";
import { Page } from "../../app/Page.tsx";
import { listOf } from "../../app/patterns.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { AddCourseLarge } from "../../ui/AddCourse.tsx";
import { BackLink } from "../../ui/BackLink.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { Surveys } from "../../ui/Surveys.tsx";
import { SideTimetable } from "../courses/Chosen.tsx";
import { BeforeCard } from "./BeforeCard.tsx";
import css from "./CoursePage.module.css";
import { Description } from "./Description.tsx";
import { GradesCard } from "./GradesCard.tsx";
import { SectionsCard, usualSections } from "./SectionsCard.tsx";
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
  } = useLoaded(code, async (data, isFirst) => {
    const course = await data.anyCourse(code);
    // The whole page can take the place of its skeleton.
    if (course && isFirst)
      await together([data.detail(code), data.requires(), usualSections(data, course)]);
    return course ?? null;
  });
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
      <div className={css.head}>
        <div className={css.about}>
          <h1 className={css.title}>{code}</h1>
          <Skeleton width="min(100%, 420px)" height={24} />
          <Skeleton width="min(100%, 560px)" height="var(--line-height)" />
          <Skeleton width="min(100%, 340px)" height={32} />
        </div>
      </div>
      <div className={css.columns}>
        <div>
          <Skeleton height={376} />
          <Skeleton height={261} />
        </div>
        <div>
          <SideTimetable isFirst />
          <Skeleton height={220} />
        </div>
      </div>
    </Page>
  );
}

function Loaded({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const { value, failed, retry } = useLoaded(course.code, (data) => data.detail(course.code));
  const detail = value?.detail;
  return (
    <Page title={`${course.code}: ${titleIn(language, course)}`}>
      <BackLink to="/explore">{t.courses}</BackLink>
      <div className={css.head}>
        <div className={css.about}>
          <h1 className={css.title}>
            {course.code}
            <span className="wide-only">: </span>
            <span>{titleIn(language, course)}</span>
          </h1>
          <Facts course={course} />
          {detail?.description && <Description>{detail.description}</Description>}
          {!detail && !failed && <Skeleton width="min(100%, 560px)" height="var(--line-height)" />}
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
          <SideTimetable isFirst />
          <BeforeCard course={course} wording={detail?.requires} precludes={detail?.precludes} />
          {detail?.surveys && <Surveys rows={detail.surveys} />}
        </div>
      </div>
    </Page>
  );
}

/** "3 credits, Computer Science, offered in Fall 2026 and Winter 2027" */
function Facts({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const subject = data?.subjects.get(course.subject);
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
