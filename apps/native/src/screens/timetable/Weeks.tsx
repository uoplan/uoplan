/** The weeks of the term. A dot marks one that differs from the usual week. */

import { date } from "@site/app/format";
import type { Term } from "@uoplan/data/schema";
import type { Plan } from "@uoplan/planner";
import { useEffect, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { say } from "../../state/overlay";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Icon } from "../../ui/Icon";
import { Words } from "../../ui/Words";
import { weekNotes } from "./weekNotes";

const text = defineText({
  en: {
    week: (day: string) => `Week of ${day}`,
  },
  fr: {
    week: (day) => `Semaine du ${day}`,
  },
});

interface Props {
  term: Term;
  plan: Plan;
  /** `null` is the usual week. */
  week: number | null;
  onChoose: (week: number | null) => void;
}

const SIZE = 44;
const GAP = 5;

export function Weeks({ term, plan, week, onChoose }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const colors = useColors();
  const strip = useRef<ScrollView>(null);
  const weeks = weekNotes(term, plan, language);
  const at = weeks.findIndex((w) => w.facts.week === week);
  useEffect(() => {
    if (at >= 0) strip.current?.scrollTo({ x: (at - 3) * (SIZE + GAP) });
  }, [at]);
  const month = (iso: string) => date(language, iso, { month: "short" });
  return (
    <ScrollView
      ref={strip}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -14 }}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: 14 }}
    >
      {weeks.map(({ facts: { week: number, monday }, note, off }, i) => {
        const chosen = i === at;
        const isNewMonth = i === 0 || month(monday) !== month(weeks[i - 1].facts.monday);
        const color = chosen ? colors.onAccent : off ? colors.mute : colors.ink;
        return (
          <Pressable
            key={number}
            accessibilityRole="button"
            accessibilityState={{ selected: chosen }}
            accessibilityLabel={[t.week(date(language, monday)), note].filter(Boolean).join(". ")}
            onPress={() => {
              onChoose(chosen ? null : number);
              say(chosen ? null : note || null);
            }}
            style={({ pressed }) => [
              styles.week,
              {
                backgroundColor: chosen ? colors.accent : colors.bg,
                transform: [{ scale: pressed ? 0.9 : 1 }],
              },
            ]}
          >
            {isNewMonth && (
              <Words
                size={12}
                line={1.15}
                color={colors.mute}
                weight={500}
                maxFontSizeMultiplier={1.2}
                style={styles.month}
              >
                {month(monday)}
              </Words>
            )}
            <Words size={15} line={1.15} color={color} weight={600} maxFontSizeMultiplier={1.2}>
              {Number(monday.slice(8))}
            </Words>
            <View
              style={[
                styles.dot,
                note !== "" && { backgroundColor: chosen ? colors.onAccent : colors.accent },
              ]}
            />
            {/* Pressing it again goes back to the usual week. */}
            {chosen && (
              <View
                style={[styles.close, { backgroundColor: colors.panel, borderColor: colors.line }]}
              >
                <Icon name="close" size={10} color={colors.ink} />
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  week: {
    alignItems: "center",
    justifyContent: "center",
    width: SIZE,
    height: SIZE,
    marginTop: 18,
    borderRadius: 12,
  },
  // Above the first week of the month.
  month: { position: "absolute", bottom: SIZE + 3, left: 2 },
  close: { position: "absolute", top: -6, right: -4, padding: 3, borderWidth: 1, borderRadius: 9 },
  dot: { position: "absolute", bottom: 5, width: 5, height: 5, borderRadius: 3 },
});
