import { Link } from "@tanstack/react-router";
import type { SchoolData } from "@uoplan/data";
import { slugify } from "@uoplan/data/words";
import { nameIn } from "../../app/format.ts";
import { usePhone } from "../../app/media.ts";
import { useSuggestions } from "../../app/suggestions.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { colorOf, FacultyIcon } from "../../ui/FacultyIcon.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./Browse.module.css";
import { CourseList } from "./CourseRow.tsx";

const text = defineText({
  en: {
    needed: "Next for your degree",
    popular: "Popular courses",
    browse: "Browse by faculty",
    all: (count: number) => `All ${count} subjects`,
  },
  fr: {
    needed: "À suivre pour votre diplôme",
    popular: "Cours populaires",
    browse: "Parcourir par faculté",
    all: (count) => `Les ${count} matières`,
  },
});

const SHOWN = 5;

/** Before anything is searched: courses to start with, then every faculty. */
export function Browse({ data }: { data: SchoolData | undefined }) {
  const t = useText(text);
  const language = useLanguage();
  const { list, forDegree } = useSuggestions();
  const rows = usePhone() ? 318 : 232;
  const faculties = data?.index.faculties.map((faculty, i) => ({
    faculty,
    // The largest are what most people look for.
    subjects: data.index.subjects
      .filter((s) => s.faculty === i && s.courses.length > 0)
      .sort((a, b) => b.courses.length - a.courses.length),
  }));
  return (
    <>
      {list?.length !== 0 && (
        <section className="stack">
          <h2>{forDegree ? t.needed : t.popular}</h2>
          {list ? (
            <CourseList courses={list.slice(0, 6)} moves />
          ) : (
            <Skeleton height={forDegree ? rows : 496} />
          )}
        </section>
      )}
      <section className="stack">
        <h2>{t.browse}</h2>
        {faculties ? (
          <ul className={css.faculties}>
            {faculties
              .filter(({ subjects }) => subjects.length > 0)
              .map(({ faculty, subjects }) => (
                <li key={faculty.slug} className="card">
                  <h3 className={colorOf(faculty.slug)}>
                    <Link to="/explore/faculty/$faculty" params={{ faculty: faculty.slug }}>
                      <span>{nameIn(language, faculty)}</span>
                      <FacultyIcon faculty={faculty.slug} />
                    </Link>
                  </h3>
                  <ul>
                    {subjects.slice(0, SHOWN).map((subject) => (
                      <li key={subject.code}>
                        <Link
                          to="/explore/discipline/$subject"
                          params={{ subject: slugify(subject.code) }}
                          className={css.subject}
                        >
                          <span className="grow">{nameIn(language, subject)}</span>
                          {/* Two subjects can have the same name. */}
                          <span className="small">{subject.code}</span>
                        </Link>
                      </li>
                    ))}
                    {subjects.length > SHOWN && (
                      <li>
                        <Link to="/explore/faculty/$faculty" params={{ faculty: faculty.slug }}>
                          {t.all(subjects.length)}
                          <Icon name="right" size={16} />
                        </Link>
                      </li>
                    )}
                  </ul>
                </li>
              ))}
          </ul>
        ) : (
          <Skeleton height={600} />
        )}
      </section>
    </>
  );
}
