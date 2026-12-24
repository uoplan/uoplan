import { Pressable, StyleSheet } from "react-native";
import { closeSheet, openSheet } from "../../state/overlay";
import { planner, usePlan } from "../../state/planner";
import { defineText, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { CourseSearch } from "../../ui/CourseSearch";
import { Icon } from "../../ui/Icon";
import { Sheet } from "../../ui/Sheet";
import { Words } from "../../ui/Words";

const text = defineText({
  en: { add: "Add a course", find: "Search by code or name" },
  fr: { add: "Ajouter un cours", find: "Chercher par code ou par nom" },
});

/** Looks like a search field, and opens the search with room for the keyboard. */
export function AddCourse() {
  const t = useText(text);
  const { field, mute, panel } = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openSheet(<AddCourseSheet />)}
      style={[styles.field, { borderColor: field, backgroundColor: panel }]}
    >
      <Icon name="search" color={mute} />
      <Words mute>{t.add}</Words>
    </Pressable>
  );
}

function AddCourseSheet() {
  const t = useText(text);
  const { courses } = usePlan();
  return (
    <Sheet tall title={t.add}>
      <CourseSearch
        autoFocus
        placeholder={t.find}
        except={courses}
        onPick={(course) => {
          void planner.add(course.code);
          closeSheet();
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 14,
  },
});
