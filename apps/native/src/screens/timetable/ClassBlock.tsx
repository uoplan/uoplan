import type { Ref } from "react";
import { Pressable, StyleSheet } from "react-native";
import type { PressableProps, View } from "react-native";
import { useColors, useCourseColors } from "../../state/theme";
import { Words } from "../../ui/Words";

interface Props extends PressableProps {
  ref?: Ref<View>;
  course: string;
  /** A few letters on when it meets, or "". */
  note: string;
  /** Everything about it, for readers. */
  label: string;
  /** The course's colour, or `null` for a class that is not held this week. */
  color: number | null | undefined;
  lifted: boolean;
}

/** One class on the week. */
export function ClassBlock({ course, note, label, color, lifted, onPress, ...rest }: Props) {
  const { field, mute } = useColors();
  const colorsOf = useCourseColors();
  const [background, ink] = color === null ? ["transparent", mute] : colorsOf(color);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.block,
        { backgroundColor: background },
        color === null && { borderColor: field, borderStyle: "dashed" },
        pressed && { transform: [{ scale: 0.96 }] },
        lifted && { boxShadow: "0 12px 28px rgba(0, 0, 0, 0.28)" },
      ]}
      {...rest}
    >
      <Words
        size={12}
        weight={700}
        line={1.1}
        color={ink}
        maxFontSizeMultiplier={1.15}
        style={styles.code}
      >
        {course}
      </Words>
      {note !== "" && (
        <Words size={12} line={1.1} color={ink} maxFontSizeMultiplier={1.2}>
          {note}
        </Words>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: {
    flex: 1,
    // "MAT 1341" is just as wide as a day on a small phone.
    paddingVertical: 5,
    paddingHorizontal: 3,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 8,
  },
  code: { letterSpacing: -0.3 },
});
