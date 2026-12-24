import { letter } from "@site/app/format";
import { averageOf } from "@site/app/marks";
import type { Taught, TaughtCourse } from "@site/pages/professor/taught";
import { View } from "react-native";
import { defineText, useText } from "../../state/text";
import { Histogram } from "../../ui/Histogram";
import { ShowMore } from "../../ui/ShowMore";
import { Heading, Words } from "../../ui/Words";
import { CourseCard } from "./CourseCard";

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

/** Every course they have taught, except those without grades that are already `listed`. */
export function TaughtCourses({ courses, listed }: Pick<Taught, "courses" | "listed">) {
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
    <>
      <Heading style={{ marginTop: 8 }}>{title}</Heading>
      <ShowMore total={courses.length} step={4}>
        {(shown) =>
          courses.slice(0, shown).map(({ course, counts, students }) => (
            <CourseCard
              key={course.code}
              course={course}
              aside={
                students > 0 && (
                  <View style={{ alignItems: "flex-end" }}>
                    <Words weight={700} size={20} line={1.2}>
                      {letter(averageOf(counts))}
                    </Words>
                    <Words size={14} mute>
                      {t.average}
                    </Words>
                  </View>
                )
              }
            >
              {students > 0 && <Histogram brief counts={counts} height={70} />}
            </CourseCard>
          ))
        }
      </ShowMore>
    </>
  );
}
