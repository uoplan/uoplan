import { titleIn } from "@site/app/format";
import type { Course } from "@uoplan/data";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { openCourse } from "../../state/links";
import { useLanguage } from "../../state/text";
import { Card } from "../../ui/Card";
import { Words } from "../../ui/Words";

interface Props {
  course: Course;
  /** At the right of the name. */
  aside?: ReactNode;
  children?: ReactNode;
}

export const CourseCard = ({ course, aside, children }: Props) => (
  <Pressable accessibilityRole="link" onPress={() => openCourse(course.code)}>
    <Card>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Words weight={700}>{course.code}</Words>
          <Words mute>{titleIn(useLanguage(), course)}</Words>
        </View>
        {aside}
      </View>
      {children}
    </Card>
  </Pressable>
);
