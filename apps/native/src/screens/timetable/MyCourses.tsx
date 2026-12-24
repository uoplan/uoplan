import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { openSheet } from "../../state/overlay";
import { planner, usePlan, usePlanner } from "../../state/planner";
import { useSuggestions } from "@site/app/suggestions";
import { defineText, useText } from "../../state/text";
import { useColors, useCourseColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import { Row } from "../../ui/Row";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { AddCourse } from "./AddCourse";
import { CourseSheet } from "./CourseSheet";
import { Preferences } from "./Preferences";

const text = defineText({
  en: {
    after10: "Start after 10",
    fridays: "Fridays off",
    preferences: "Preferences",
    needed: "Next for your degree",
    popular: "Popular courses",
    changed: "its section changed, please check",
    checking: "Checking for section changes",
    offline: "Could not check for section changes",
  },
  fr: {
    after10: "Après 10 h",
    fridays: "Vendredis libres",
    preferences: "Préférences",
    needed: "À suivre pour votre diplôme",
    popular: "Cours populaires",
    changed: "sa section a changé, vérifiez-la",
    checking: "Vérification des sections",
    offline: "Impossible de vérifier les sections",
  },
});

/** Below the week: quick preferences, the courses, and adding more. */
export function MyCourses() {
  const t = useText(text);
  const { mute } = useColors();
  const courseColors = useCourseColors();
  const { courses, colors } = usePlan();
  const status = usePlanner((s) => s.status);
  const changed = usePlanner((s) => s.changed);
  return (
    <View style={{ gap: 10, paddingTop: 12 }}>
      <QuickPreferences />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -14 }}
        contentContainerStyle={{ gap: 6, paddingHorizontal: 14 }}
      >
        {courses.map((code) => {
          const [background, ink] = courseColors(colors[code]);
          const isChanged = changed.includes(code);
          return (
            <Pressable
              key={code}
              accessibilityRole="button"
              accessibilityLabel={isChanged ? `${code}, ${t.changed}` : code}
              onPress={() => openSheet(<CourseSheet code={code} />)}
              style={[styles.course, { backgroundColor: background }]}
            >
              {isChanged && <Icon name="warning" size={16} color={ink} />}
              <Words weight={700} color={ink}>
                {code}
              </Words>
            </Pressable>
          );
        })}
      </ScrollView>
      {changed.map((code) => (
        <Words key={code} size={14} mute>
          {code}: {t.changed}
        </Words>
      ))}
      {status !== "idle" && (
        <Words size={14} color={mute} accessibilityLiveRegion="polite">
          {status === "loading" ? t.checking : t.offline}
        </Words>
      )}
      <AddCourse />
      <Suggestions />
    </View>
  );
}

const TEN = 10 * 60;
const FRIDAY = 4;

function QuickPreferences() {
  const t = useText(text);
  const { earliest, daysOff } = usePlanner((s) => s.preferences);
  const friday = daysOff.includes(FRIDAY);
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Button
        title={t.after10}
        pressed={earliest === TEN}
        onPress={() => void planner.prefer({ earliest: earliest === TEN ? undefined : TEN })}
      />
      <Button
        title={t.fridays}
        pressed={friday}
        onPress={() =>
          void planner.prefer({
            daysOff: friday ? daysOff.filter((d) => d !== FRIDAY) : [...daysOff, FRIDAY],
          })
        }
      />
      <Button
        iconOnly
        icon="tune"
        title={t.preferences}
        onPress={() => openSheet(<Preferences />)}
        style={{ marginLeft: "auto" }}
      />
    </View>
  );
}

function Suggestions() {
  const t = useText(text);
  const { list, forDegree } = useSuggestions();
  if (list?.length === 0) return null;
  return (
    <View style={{ gap: 8, paddingTop: 6 }}>
      <Heading level={3}>{forDegree ? t.needed : t.popular}</Heading>
      {list
        ? list
            .slice(0, 3)
            .map(({ code, title }) => (
              <Row
                key={code}
                raised
                title={code}
                sub={title}
                action="plus"
                onPress={() => void planner.add(code)}
              />
            ))
        : Array.from({ length: 3 }, (_, i) => <Skeleton key={i} height={63} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  course: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
});
