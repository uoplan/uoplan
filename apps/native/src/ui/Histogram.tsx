import { percent } from "@site/app/format";
import { LETTERS } from "@uoplan/data/schema";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { defineText, useLanguage, useText } from "../state/text";
import { useColors } from "../state/theme";
import { Words } from "./Words";

const text = defineText({
  en: { label: "Share of students by grade" },
  fr: { label: "Part des étudiants par note" },
});

interface Props {
  /** Students by letter, in the order of `LETTERS`. */
  counts: readonly number[];
  /** Of the tallest bar. */
  height?: number;
  /** For a small chart: names only the lowest and highest grade. */
  brief?: boolean;
}

/** Worst grade first, as people read from low to high. */
const ORDER = LETTERS.map((letter, i) => ({ letter, i })).reverse();

/** How grades were spread. A press on a bar shows its share. */
export function Histogram({ counts, height = 140, brief }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const { series1 } = useColors();
  const [pressed, setPressed] = useState<number>();
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  const shares = counts.map((count) => count / total);
  const top = Math.max(...shares, 0.01);
  const named = pressed ?? shares.indexOf(top);
  // An E is rare enough that most courses never had one.
  const columns = ORDER.filter(({ letter, i }) => letter !== "E" || shares[i] > 0);
  const spoken = columns.map(({ letter, i }) => `${letter} ${percent(language, shares[i])}`);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${t.label}. ${spoken.join(", ")}`}
      style={{ flexDirection: "row", gap: brief ? 4 : 6 }}
    >
      {columns.map(({ letter, i }, at) => (
        <Pressable
          key={letter}
          disabled={brief}
          onPress={() => setPressed(i)}
          style={{ flex: 1, justifyContent: "flex-end", height: height + (brief ? 22 : 46) }}
        >
          {!brief && i === named && (
            <Words size={14} weight={600} line={1.4} center style={styles.value}>
              {percent(language, shares[i])}
            </Words>
          )}
          <View
            style={{
              height: Math.max(3, (shares[i] / top) * height),
              borderRadius: 5,
              backgroundColor: series1,
              opacity: pressed === undefined || pressed === i ? 1 : 0.55,
            }}
          />
          <View style={styles.letter}>
            {(!brief || at === 0 || at === columns.length - 1) && (
              <Words size={13} mute center maxFontSizeMultiplier={1.2}>
                {letter}
              </Words>
            )}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Both are wider than a bar, and stay centred on it.
  value: { alignSelf: "center", width: 48 },
  letter: { alignSelf: "center", width: 30, height: 22, paddingTop: 2 },
});
