import type { Course, SchoolData } from "@uoplan/data";
import type { Subject as SubjectData } from "@uoplan/data/schema";
import { courseSlug, slugify } from "@uoplan/data/words";
import { Link, useParams } from "@tanstack/react-router";
import { isOffered, levelOf } from "../../app/courses.ts";
import { useLoaded } from "../../app/data.ts";
import { Failed, NotFound } from "../../app/Failed.tsx";
import { letter, nameIn, termName, titleIn } from "../../app/format.ts";
import { weighted } from "../../app/marks.ts";
import { Page } from "../../app/Page.tsx";
import { useTerm } from "../../app/planner.ts";
import { useHere } from "../../app/place.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { BackLink } from "../../ui/BackLink.tsx";
import { Button, LinkButton } from "../../ui/Button.tsx";
import { PageHead } from "../../ui/PageHead.tsx";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { BesideTimetable, SideTimetable } from "../courses/Chosen.tsx";
import { subjectAverages } from "../trends/averages.ts";
import { GradeChart } from "../trends/GradeChart.tsx";
import css from "./Subject.module.css";

const text = defineText({
  en: {
    title: "Subject",
    courses: "Courses",
    count: (n: number) => `${n} ${n === 1 ? "course" : "courses"}`,
    average: "average grade",
    averageShort: "Average",
    compare: "Compare with another subject",
    offered: (term: string) => `Offered in ${term}`,
    notOffered: (term: string) => `Not offered in ${term}`,
    preparatory: "Preparatory courses",
    level: (level: number) => `${level * 1000}-level courses`,
    none: "This subject has no courses in the current catalogue.",
  },
  fr: {
    title: "Matière",
    courses: "Cours",
    count: (n) => `${n} cours`,
    average: "note moyenne",
    averageShort: "Moyenne",
    compare: "Comparer à une autre matière",
    offered: (term) => `Offert, ${term.toLowerCase()}`,
    notOffered: (term) => `Non offert, ${term.toLowerCase()}`,
    preparatory: "Cours préparatoires",
    level: (level) => `Cours de niveau ${level * 1000}`,
    none: "Cette matière n’a aucun cours dans l’annuaire actuel.",
  },
});

export function Subject() {
  const t = useText(text);
  const { subject: address } = useParams({ from: "/explore/discipline/$subject" });
  const { value: data, failed, retry } = useLoaded("data", (d) => d);
  if (failed) {
    return (
      <Page title={t.title}>
        <Failed retry={retry} />
      </Page>
    );
  }
  if (!data) {
    return (
      <Page title={t.title}>
        <BackLink to="/explore">{t.courses}</BackLink>
        <Skeleton width={360} height={36} />
        <Skeleton height={520} />
      </Page>
    );
  }
  const subject = data.subjects.get(address.toUpperCase());
  return subject ? <Details key={subject.code} data={data} subject={subject} /> : <NotFound />;
}

function Details({ data, subject }: { data: SchoolData; subject: SubjectData }) {
  const t = useText(text);
  const language = useLanguage();
  const trends = useLoaded("trends", (d) => d.trends());
  const courses = [...data.courses.values()].filter((c) => c.subject === subject.code);
  const faculty = subject.faculty === null ? undefined : data.index.faculties[subject.faculty];
  const average = weighted(courses.map((c) => [c.average, c.students]));
  // Some subjects from before are only known by their code.
  const own = nameIn(language, subject);
  const name = own === subject.code ? own : `${subject.code}: ${own}`;
  return (
    <Page title={name}>
      <BackLink to="/explore">{t.courses}</BackLink>
      <PageHead
        title={name}
        facts={
          <>
            {faculty && (
              <li>
                <Link to="/explore/faculty/$faculty" params={{ faculty: faculty.slug }}>
                  {nameIn(language, faculty)}
                </Link>
              </li>
            )}
            {courses.length > 0 && <li>{t.count(courses.length)}</li>}
            {average > 0 && (
              <li>
                <b>{letter(average)}</b> {t.average}
              </li>
            )}
          </>
        }
        action={
          courses.length > 0 && (
            <LinkButton
              to="/explore/compare/$what"
              params={{ what: "disciplines" }}
              search={{ ids: slugify(subject.code) }}
            >
              {t.compare}
            </LinkButton>
          )
        }
      />
      {average > 0 ? (
        <div className={css.columns}>
          <div className={css.side}>
            {!trends.failed && (
              <GradeChart
                averages={
                  trends.value ? subjectAverages(trends.value, subject.code, "regular") : undefined
                }
              />
            )}
            <SideTimetable />
          </div>
          <Courses courses={courses} />
        </div>
      ) : (
        <BesideTimetable>
          <Courses courses={courses} />
        </BesideTimetable>
      )}
    </Page>
  );
}

/** A card for each level, with a button to see only what is offered. */
function Courses({ courses }: { courses: readonly Course[] }) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const [onlyOffered, setOnlyOffered] = useHere("offered", false);
  const offered = courses.filter((c) => isOffered(c, term?.id ?? null));
  const shown = onlyOffered ? offered : courses;
  const levels = [...new Set(shown.map(levelOf))].toSorted((a, b) => a - b);
  if (courses.length === 0) return <p className="mute">{t.none}</p>;
  return (
    <div className={css.levels}>
      {term && offered.length > 0 && offered.length < courses.length && (
        <Button
          pressed={onlyOffered}
          className={css.filter}
          onClick={() => setOnlyOffered(!onlyOffered)}
        >
          {t.offered(termName(language, term))}
        </Button>
      )}
      {levels
        .map((level) => ({ level, list: shown.filter((c) => levelOf(c) === level) }))
        .map(({ level, list }) => (
          <section key={`${level} ${onlyOffered}`} className={`card stack ${css.level}`}>
            <div className={css.head}>
              <h2>{level === 0 ? t.preparatory : t.level(level)}</h2>
              {list.some((course) => course.average > 0) && (
                <span className="mute small" aria-hidden="true">
                  {t.averageShort}
                </span>
              )}
            </div>
            <ShowMore total={list.length} step={12}>
              {(count) => (
                <ul className={css.rows}>
                  {list.slice(0, count).map((course) => (
                    <CourseLine key={course.code} course={course} />
                  ))}
                </ul>
              )}
            </ShowMore>
          </section>
        ))}
    </div>
  );
}

function CourseLine({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const offered = isOffered(course, term?.id ?? null);
  return (
    <li>
      <Link
        to="/explore/course/$course"
        params={{ course: courseSlug(course.code) }}
        className={css.course}
      >
        <span className="grow">
          <b>{course.code}</b> {titleIn(language, course)}
          {term && !offered && (
            <span className="mute small">{t.notOffered(termName(language, term))}</span>
          )}
        </span>
        {course.average > 0 && (
          <span className={css.average}>
            <span className="hidden">{t.averageShort} </span>
            <b>{letter(course.average)}</b>
          </span>
        )}
      </Link>
    </li>
  );
}
