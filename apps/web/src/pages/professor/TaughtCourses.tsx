import { letter, termName } from "../../app/format.ts";
import { averageOf } from "../../app/marks.ts";
import { sectionTimes } from "../../app/sections.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Histogram } from "../../ui/Histogram.tsx";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { CourseCard } from "./CourseCard.tsx";
import css from "./Professor.module.css";
import type { Taught, TaughtCourse } from "./taught.ts";

const text = defineText({
  en: { title: "Courses taught", average: "Average" },
  fr: { title: "Cours donnés", average: "Moyenne" },
});

interface Props {
  taught: Taught;
  /** Too few courses for a row of their own. */
  few: boolean;
}

/** One card for each course, those of the coming terms first. */
export function TaughtCourses({ taught, few }: Props) {
  const t = useText(text);
  const { listed } = taught;
  const courses = taught.courses.toSorted(
    (a, b) => Number(listed.has(b.course.code)) - Number(listed.has(a.course.code)),
  );
  const cards = (shown: readonly TaughtCourse[]) =>
    shown.map((one) => <Card key={one.course.code} {...one} teaching={taught.teaching} />);
  if (few) {
    return (
      <>
        <h2 className="hidden">{t.title}</h2>
        {cards(courses)}
      </>
    );
  }
  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <ShowMore total={courses.length} step={9}>
        {(count) => <div className={css.grid}>{cards(courses.slice(0, count))}</div>}
      </ShowMore>
    </section>
  );
}

type CardProps = TaughtCourse & Pick<Taught, "teaching">;

function Card({ course, counts, students, teaching }: CardProps) {
  const t = useText(text);
  const language = useLanguage();
  const terms = teaching.flatMap(({ term, courses }) => {
    const sections = courses.find((c) => c.course.code === course.code)?.sections;
    if (!sections) return [];
    // Of lectures, labs and so on, only the first kind.
    const times = sections
      .filter(({ type }) => type === sections[0].type)
      .map((section) => sectionTimes(language, section));
    return [{ name: termName(language, term), times: [...new Set(times)].slice(0, 4) }];
  });
  return (
    <CourseCard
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
      {terms.length > 0 && (
        <span className={css.terms}>
          {terms.map(({ name, times }) => (
            <span key={name}>
              <b>{name}</b>
              <span>
                {times.map((time) => (
                  <span key={time}>{time}</span>
                ))}
              </span>
            </span>
          ))}
        </span>
      )}
      {students > 0 && <Histogram series={[{ counts }]} height={84} brief />}
    </CourseCard>
  );
}
