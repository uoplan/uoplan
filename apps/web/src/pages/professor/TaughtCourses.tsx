import type { CourseCode } from "@uoplan/data/schema";
import { letter } from "../../app/format.ts";
import { averageOf } from "../../app/marks.ts";
import { defineText, useText } from "../../app/text.ts";
import { Histogram } from "../../ui/Histogram.tsx";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { CourseCard } from "./CourseCard.tsx";
import css from "./Professor.module.css";
import type { TaughtCourse } from "./taught.ts";

const text = defineText({
  en: {
    courses: "Courses taught",
    grades: "Grades by course",
    others: "Other courses taught",
    average: "Average",
  },
  fr: {
    courses: "Cours donnés",
    grades: "Notes par cours",
    others: "Autres cours donnés",
    average: "Moyenne",
  },
});

interface Taught {
  courses: readonly TaughtCourse[];
  listed: ReadonlySet<CourseCode>;
}

/** Every course they have taught, except those without grades that are already `listed`. */
export function TaughtCourses({ courses, listed }: Taught) {
  const t = useText(text);
  const graded = courses.filter((c) => c.students > 0);
  const others = courses.filter((c) => c.students === 0 && !listed.has(c.course.code));
  const first = graded.length === 0 && listed.size === 0;
  return (
    <>
      <CourseCards title={t.grades} courses={graded} />
      <CourseCards title={first ? t.courses : t.others} courses={others} />
    </>
  );
}

function CourseCards({ title, courses }: { title: string; courses: readonly TaughtCourse[] }) {
  const t = useText(text);
  if (courses.length === 0) return null;
  return (
    <section className="stack">
      <h2>{title}</h2>
      <ShowMore total={courses.length} step={6}>
        {(shown) => (
          <div className={css.grid}>
            {courses.slice(0, shown).map(({ course, counts, students }) => (
              <CourseCard
                key={course.code}
                course={course}
                aside={
                  students > 0 && (
                    <span className={css.average}>
                      <b>{letter(averageOf(counts))}</b>
                      <span className="mute small">{t.average}</span>
                    </span>
                  )
                }
              >
                {students > 0 && <Histogram series={[{ counts }]} height={84} brief />}
              </CourseCard>
            ))}
          </div>
        )}
      </ShowMore>
    </section>
  );
}
