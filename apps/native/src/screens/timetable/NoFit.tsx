import { termName, time } from "@site/app/format";
import { listOf } from "@site/app/patterns";
import type { Problem, Rule } from "@uoplan/planner";
import { StyleSheet, View } from "react-native";
import { planner, usePlanner, useTerm } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Heading, Words } from "../../ui/Words";

const text = defineText({
  en: {
    away: (courses: string, term: string) => `${courses}: no classes in ${term}`,
    awayWhy: "Take it out to see a timetable for the rest.",
    clash: (a: string, b: string) => `${a} and ${b} always overlap`,
    clashWhy: "Every section of one meets at the same time as the other. Keep one of them.",
    rules: "Nothing fits your preferences",
    rulesWhy: "These courses do fit together if you give way on one thing.",
    none: "These courses do not fit together",
    noneWhy: "Take one out, or swap it for another.",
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
    awayWhy: "Retirez-le pour voir un horaire avec les autres.",
    clash: (a, b) => `${a} et ${b} se chevauchent toujours`,
    clashWhy: "Toutes les sections de l’un ont lieu en même temps que l’autre. Gardez-en un.",
    rules: "Rien ne respecte vos préférences",
    rulesWhy: "Ces cours vont ensemble si vous cédez sur un point.",
    none: "Ces cours ne vont pas ensemble",
    noneWhy: "Retirez-en un, ou remplacez-le.",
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
  const { line } = useColors();
  const term = useTerm();
  const { earliest = 0, latest = 0 } = usePlanner((s) => s.preferences);
  const rule = (r: Rule) =>
    r === "earliest" ? t.earliest(time(earliest)) : r === "latest" ? t.latest(time(latest)) : t[r];

  let title = t.none;
  let why = t.noneWhy;
  let remove = ruledOut;
  if (missing.length > 0) {
    title = t.away(listOf(language, missing), term ? termName(language, term) : "");
    why = t.awayWhy;
    remove = missing;
  } else if (drop.length > 0) {
    title = t.rules;
    why = t.rulesWhy;
    remove = [];
  } else if (clashes.length > 0) {
    title = t.clash(...clashes[0]);
    why = t.clashWhy;
    [remove] = clashes;
  }
  return (
    <View style={styles.place}>
      <Card accessibilityRole="alert" style={[styles.card, { borderColor: line }]}>
        <Heading>{title}</Heading>
        <Words mute>{why}</Words>
        <View style={styles.actions}>
          {missing.length === 0 &&
            drop
              .slice(0, 3)
              .map((r, i) => (
                <Button
                  key={r}
                  look={i === 0 ? "primary" : "plain"}
                  title={rule(r)}
                  onPress={() => void give[r]()}
                />
              ))}
          {remove.slice(0, 3).map((code) => (
            <Button key={code} title={t.remove(code)} onPress={() => void planner.remove(code)} />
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
    margin: 12,
    borderWidth: 1,
    boxShadow: "0 12px 36px rgba(0, 0, 0, 0.16)",
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
