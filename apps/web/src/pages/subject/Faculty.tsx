import type { Faculty, ProgramSummary, Subject } from "@uoplan/data/schema";
import { slugify } from "@uoplan/data/words";
import { Link, useParams } from "@tanstack/react-router";
import { useLoaded } from "../../app/data.ts";
import { Failed, NotFound } from "../../app/Failed.tsx";
import { letter, nameIn } from "../../app/format.ts";
import { weighted } from "../../app/marks.ts";
import { Page } from "../../app/Page.tsx";
import { programTitle } from "../../app/programs.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { BackLink } from "../../ui/BackLink.tsx";
import { FacultyIcon } from "../../ui/FacultyIcon.tsx";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { programsIn } from "./programsIn.ts";
import css from "./Subject.module.css";

const text = defineText({
  en: {
    title: "Faculty",
    courses: "Courses",
    subjects: "Subjects",
    count: (n: number) => `${n} ${n === 1 ? "course" : "courses"}`,
    average: "Average",
    degree: "Degrees in these subjects",
    minor: "Minors in these subjects",
    other: "Certificates and options in these subjects",
  },
  fr: {
    title: "Faculté",
    courses: "Cours",
    subjects: "Matières",
    count: (n) => `${n} cours`,
    average: "Moyenne",
    degree: "Diplômes dans ces matières",
    minor: "Mineures dans ces matières",
    other: "Certificats et options dans ces matières",
  },
});

const KINDS = ["degree", "minor", "other"] as const;

export function FacultyPage() {
  const t = useText(text);
  const { faculty: address } = useParams({ from: "/explore/faculty/$faculty" });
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
        <div className={css.subjects}>
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} height={76} />
          ))}
        </div>
      </Page>
    );
  }
  const at = data.index.faculties.findIndex(({ slug }) => slug === address.toLowerCase());
  if (at < 0) return <NotFound />;
  return (
    <Details
      key={at}
      faculty={data.index.faculties[at]}
      subjects={data.index.subjects.filter((s) => s.faculty === at)}
    />
  );
}

interface Props {
  faculty: Faculty;
  subjects: readonly Subject[];
}

function Details({ faculty, subjects }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const programs = useLoaded(`programs of ${faculty.slug}`, async (d) =>
    programsIn(await d.programs(d.index.programYears[0].year), d.index.subjects, subjects),
  );
  // Subjects whose courses are all gone only have a page for old links.
  const current = subjects
    .filter((subject) => subject.courses.length > 0)
    .toSorted((a, b) => nameIn(language, a).localeCompare(nameIn(language, b), language));
  return (
    <Page title={nameIn(language, faculty)}>
      <BackLink to="/explore">{t.courses}</BackLink>
      <h1 className={css.name}>
        <FacultyIcon faculty={faculty.slug} />
        {nameIn(language, faculty)}
      </h1>
      <section className="stack">
        <h2>{t.subjects}</h2>
        <ul className={css.subjects}>
          {current.map((subject) => (
            <li key={subject.code}>
              <SubjectCard subject={subject} />
            </li>
          ))}
        </ul>
      </section>
      {programs.failed && <Failed retry={programs.retry} />}
      {KINDS.map((kind) => (
        <Programs
          key={kind}
          title={t[kind]}
          programs={programs.value?.filter((p) => p.kind === kind) ?? []}
        />
      ))}
    </Page>
  );
}

function SubjectCard({ subject }: { subject: Subject }) {
  const t = useText(text);
  const language = useLanguage();
  // The fifth and sixth parts of a row: its average, and of how many students.
  const average = weighted(subject.courses.map((row) => [row[4] ?? 0, row[5] ?? 0]));
  return (
    <Link
      to="/explore/discipline/$subject"
      params={{ subject: slugify(subject.code) }}
      className={`card ${css.subject}`}
    >
      <span className="grow">
        <b>{nameIn(language, subject)}</b>
        <span className="mute small">
          {subject.code}, {t.count(subject.courses.length)}
        </span>
      </span>
      {average > 0 && (
        <span className={css.average}>
          <b>{letter(average)}</b>
          <span className="mute small">{t.average}</span>
        </span>
      )}
    </Link>
  );
}

function Programs({ title, programs }: { title: string; programs: readonly ProgramSummary[] }) {
  if (programs.length === 0) return null;
  return (
    <section className="card stack">
      <h2>{title}</h2>
      <ShowMore total={programs.length} step={12}>
        {(shown) => (
          <ul className={css.programs}>
            {programs.slice(0, shown).map((program) => (
              <li key={program.slug}>
                <Link to="/explore/program/$" params={{ _splat: program.slug }}>
                  {programTitle(program.title)}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </ShowMore>
    </section>
  );
}
