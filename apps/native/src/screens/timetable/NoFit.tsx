import { explainProblem } from "@site/app/problem";
import type { Problem } from "@uoplan/planner";
import { StyleSheet, View } from "react-native";
import { planner, usePlanner, useTerm } from "../../state/planner";
import { useLanguage } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Words } from "../../ui/Words";

/** Why there is no timetable, and the smallest changes that would make one. */
export function NoFit({ problem }: { problem: Problem }) {
  const language = useLanguage();
  const { accent, line, soft } = useColors();
  const term = useTerm();
  const preferences = usePlanner((s) => s.preferences);
  const { reasons, fixes, label } = explainProblem(language, problem, preferences, term);
  return (
    <View style={styles.place}>
      <Card accessibilityRole="alert" style={[styles.card, { borderColor: line }]}>
        {reasons.map((reason) => (
          <Words key={reason} weight={600}>
            {reason}
          </Words>
        ))}
        {label && (
          <Words size={14} mute style={{ marginTop: 6 }}>
            {label}
          </Words>
        )}
        <View style={styles.fixes}>
          {fixes.map(({ title, rules, courses }) => (
            <Button
              key={title}
              color={accent}
              style={{ backgroundColor: soft, borderColor: "transparent" }}
              title={title}
              onPress={() =>
                void (rules ? planner.allow(rules) : planner.remove(...(courses ?? [])))
              }
            />
          ))}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  place: {
    pointerEvents: "box-none",
    ...StyleSheet.absoluteFill,
    zIndex: 6,
    top: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    maxWidth: 400,
    gap: 4,
    padding: 16,
    margin: 12,
    borderWidth: 1,
    boxShadow: "0 12px 36px rgba(0, 0, 0, 0.16)",
  },
  fixes: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
});
