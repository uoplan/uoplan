import { termName, time } from "@site/app/format";
import { listOf } from "@site/app/patterns";
import type { Problem, Rule } from "@uoplan/planner";
import { StyleSheet, View } from "react-native";
import { planner, usePlanner, useTerm } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Heading } from "../../ui/Words";

const text = defineText({
  en: {
    away: (courses: string, term: string) => `${courses}: no classes in ${term}`,
    clash: (a: string, b: string) => `${a} and ${b} always overlap`,
    rules: "Nothing fits your preferences",
    none: "These courses do not fit together",
    remove: (code: string) => `Remove ${code}`,
    earliest: (at: string) => `Allow classes before ${at}`,
    latest: (at: string) => `Allow classes after ${at}`,
    daysOff: "Allow classes on days off",
    blocked: "Clear blocked time",
    place: "Allow classes on campus and online",
    includeFull: "Include full sections",
    pins: "Choose sections again",
  },
  fr: {
    away: (courses, term) => `${courses} : aucun cours à la session ${term}`,
    clash: (a, b) => `${a} et ${b} se chevauchent toujours`,
    rules: "Rien ne respecte vos préférences",
    none: "Ces cours ne vont pas ensemble",
    remove: (code) => `Retirer ${code}`,
    earliest: (at) => `Accepter des cours avant ${at}`,
    latest: (at) => `Accepter des cours après ${at}`,
    daysOff: "Accepter des cours les jours libres",
    blocked: "Effacer les plages bloquées",
    place: "Accepter le campus et l’en ligne",
    includeFull: "Inclure les sections complètes",
    pins: "Choisir d’autres sections",
  },
});

const give: Record<Rule, () => Promise<void>> = {
  earliest: () => planner.prefer({ earliest: undefined }),
  latest: () => planner.prefer({ latest: undefined }),
  daysOff: () => planner.prefer({ daysOff: [] }),
  blocked: () => planner.block([]),
  place: () => planner.prefer({ place: undefined }),
  includeFull: () => planner.prefer({ includeFull: true }),
  pins: () => planner.unpin(),
};

/** Why there is no timetable, and what would help. */
export function NoFit({ problem: { missing, ruledOut, clashes, drop } }: { problem: Problem }) {
  const t = useText(text);
  const language = useLanguage();
  const { accent, line, soft } = useColors();
  const help = { backgroundColor: soft, borderColor: "transparent" };
  const term = useTerm();
  const { earliest = 0, latest = 0 } = usePlanner((s) => s.preferences);
  const rule = (r: Rule) =>
    r === "earliest" ? t.earliest(time(earliest)) : r === "latest" ? t.latest(time(latest)) : t[r];

  let title = t.none;
  let remove = ruledOut;
  if (missing.length > 0) {
    title = t.away(listOf(language, missing), term ? termName(language, term) : "");
    remove = missing;
  } else if (drop.length > 0) {
    title = t.rules;
    remove = [];
  } else if (clashes.length > 0) {
    title = t.clash(...clashes[0]);
    [remove] = clashes;
  }
  return (
    <View style={styles.place}>
      <Card accessibilityRole="alert" style={[styles.card, { borderColor: line }]}>
        <Heading level={3}>{title}</Heading>
        <View style={styles.actions}>
          {missing.length === 0 &&
            drop
              .slice(0, 3)
              .map((r) => (
                <Button
                  key={r}
                  color={accent}
                  style={help}
                  title={rule(r)}
                  onPress={() => void give[r]()}
                />
              ))}
          {remove.slice(0, 3).map((code) => (
            <Button
              key={code}
              color={accent}
              style={help}
              title={t.remove(code)}
              onPress={() => void planner.remove(code)}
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
    padding: 16,
    margin: 12,
    borderWidth: 1,
    boxShadow: "0 12px 36px rgba(0, 0, 0, 0.16)",
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
