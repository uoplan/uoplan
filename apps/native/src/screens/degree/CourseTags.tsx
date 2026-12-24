import { Pressable, StyleSheet, View } from "react-native";
import { defineText, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Icon } from "../../ui/Icon";
import { Words } from "../../ui/Words";

const text = defineText({
  en: { remove: (code: string) => `Remove ${code}` },
  fr: { remove: (code) => `Retirer ${code}` },
});

interface Props {
  codes: readonly string[];
  onRemove: (position: number) => void;
}

/** Chosen courses, each of which goes away when pressed. */
export function CourseTags({ codes, onRemove }: Props) {
  const t = useText(text);
  const { bg } = useColors();
  if (codes.length === 0) return null;
  return (
    <View style={styles.tags}>
      {codes.map((code, i) => (
        <Pressable
          key={`${code} ${i}`}
          accessibilityRole="button"
          accessibilityLabel={t.remove(code)}
          onPress={() => onRemove(i)}
          style={[styles.tag, { backgroundColor: bg }]}
        >
          <Words weight={600}>{code}</Words>
          <Icon name="close" size={14} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
});
