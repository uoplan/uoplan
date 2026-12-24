/** The weeks of the term. A dot marks one that differs from the usual week. */

import { date } from "@site/app/format";
import type { Term } from "@uoplan/data/schema";
import type { Plan } from "@uoplan/planner";
import { useEffect, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Words } from "../../ui/Words";
import { weekNotes } from "./weekNotes";

const text = defineText({
  en: {
    week: (day: string) => `Week of ${day}`,
    usual: "Back to usual week",
    same: "Same as usual",
  },
  fr: {
    week: (day) => `Semaine du ${day}`,
    usual: "Revenir à la semaine habituelle",
    same: "Comme d’habitude",
  },
});

interface Props {
  term: Term;
  plan: Plan;
  /** `null` is the usual week. */
  week: number | null;
  onChoose: (week: number | null) => void;
}

const WIDTH = 44;

export function Weeks({ term, plan, week, onChoose }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const colors = useColors();
  const strip = useRef<ScrollView>(null);
  const weeks = weekNotes(term, plan, language);
  const at = weeks.findIndex((w) => w.facts.week === week);
  useEffect(() => {
    if (at >= 0) strip.current?.scrollTo({ x: (at - 3) * WIDTH });
  }, [at]);
  const month = (iso: string) => date(language, iso, { month: "short" });
  return (
    <View>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false}>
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
              onPress={() => onChoose(chosen ? null : number)}
              style={[styles.week, chosen && { backgroundColor: colors.accent }]}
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
            </Pressable>
          );
        })}
      </ScrollView>
      {at >= 0 && (
        <View style={styles.note}>
          <Words size={15} accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
            {weeks[at].note || t.same}
          </Words>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onChoose(null)}>
            <Words size={15} weight={600} color={colors.accent}>
              {t.usual}
            </Words>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  week: {
    alignItems: "center",
    justifyContent: "center",
    width: WIDTH,
    height: WIDTH,
    marginTop: 18,
    borderRadius: 12,
  },
  // Above the first week of the month.
  month: { position: "absolute", bottom: WIDTH + 2, left: 6 },
  dot: { position: "absolute", bottom: 5, width: 5, height: 5, borderRadius: 3 },
  note: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, paddingVertical: 4 },
});
