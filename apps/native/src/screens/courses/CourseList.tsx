import { isOffered } from "@site/app/courses";
import { letter, rating, termName, titleIn } from "@site/app/format";
import type { Course } from "@uoplan/data";
import { Pressable, StyleSheet, View } from "react-native";
import { openCourse } from "../../state/links";
import { useTerm } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { AddCourse } from "../../ui/AddCourse";
import { Card } from "../../ui/Card";
import { Lines } from "../../ui/Lines";
import { Marks } from "../../ui/Marks";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    average: "Average",
    rating: "Rating",
    away: (term: string) => `Not offered in ${term}`,
  },
  fr: {
    average: "Moyenne",
    rating: "Avis",
    away: (term) => `Pas offert à la session ${term.toLowerCase()}`,
  },
});

/** Courses one under the other, in a card. */
export const CourseList = ({ courses }: { courses: readonly Course[] }) => (
  <Card>
    <Lines>
      {courses.map((course) => (
        <CourseRow key={course.code} course={course} />
      ))}
    </Lines>
  </Card>
);

function CourseRow({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const { code, average, survey } = course;
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="link" style={{ flex: 1 }} onPress={() => openCourse(code)}>
        <Words weight={700} size={17}>
          {code}
        </Words>
        <Words mute>{titleIn(language, course)}</Words>
        {term && !isOffered(course, term.id) && (
          <Words size={14} mute>
            {t.away(termName(language, term))}
          </Words>
        )}
        <Marks
          items={[
            [t.average, average > 0 && letter(average)],
            [t.rating, survey > 0 && `${rating(language, Math.round(survey / 10))} / 5`],
          ]}
        />
      </Pressable>
      <AddCourse course={course} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
});
