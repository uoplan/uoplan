import { letter, termName } from "@site/app/format";
import { averageOf } from "@site/app/marks";
import { sectionTimes } from "@site/app/sections";
import type { Taught, TaughtCourse } from "@site/pages/professor/taught";
import { StyleSheet, View } from "react-native";
import { defineText, useLanguage, useText } from "../../state/text";
import { Histogram } from "../../ui/Histogram";
import { ShowMore } from "../../ui/ShowMore";
import { Heading, Words } from "../../ui/Words";
import { CourseCard } from "./CourseCard";

const text = defineText({
  en: { title: "Courses taught", average: "Average" },
  fr: { title: "Cours donnés", average: "Moyenne" },
});

/** One card for each course, those of the coming terms first. */
export function TaughtCourses({ taught }: { taught: Taught }) {
  const t = useText(text);
  const { listed, teaching } = taught;
  const courses = [...taught.courses].sort(
    (a, b) => Number(listed.has(b.course.code)) - Number(listed.has(a.course.code)),
  );
  if (courses.length === 0) return null;
  return (
    <>
      <Heading style={{ marginTop: 8 }}>{t.title}</Heading>
      <ShowMore total={courses.length} step={5}>
        {(shown) =>
          courses
            .slice(0, shown)
            .map((one) => <OneCourse key={one.course.code} {...one} teaching={teaching} />)
        }
      </ShowMore>
    </>
  );
}

function OneCourse({
  course,
  counts,
  students,
  teaching,
}: TaughtCourse & Pick<Taught, "teaching">) {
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
      {terms.map(({ name, times }) => (
        <View key={name} style={styles.term}>
          <Words size={15} weight={600}>
            {name}
          </Words>
          <Words size={15} style={{ flex: 1 }}>
            {times.join("\n")}
          </Words>
        </View>
      ))}
      {students > 0 && <Histogram brief counts={counts} height={70} />}
    </CourseCard>
  );
}

const styles = StyleSheet.create({ term: { flexDirection: "row", gap: 12 } });
