import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { defineText, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { CourseText } from "../../ui/CourseText";
import { Link } from "../../ui/Link";
import { Words } from "../../ui/Words";

const text = defineText({
  en: { more: "Read more", less: "Show less" },
  fr: { more: "Lire la suite", less: "Réduire" },
});

/** The catalogue's description: a line of it, as most people know what they came for. */
export function Description({ children }: { children: string }) {
  const t = useText(text);
  const { accent } = useColors();
  const [isOpen, setOpen] = useState(false);
  if (children.length < 50) return <Words mute>{children}</Words>;
  if (isOpen) {
    return (
      <View>
        <CourseText>{children}</CourseText>
        <Link style={styles.less} onPress={() => setOpen(false)}>
          {t.less}
        </Link>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: false }}
      onPress={() => setOpen(true)}
      style={styles.line}
    >
      <Words mute numberOfLines={1} style={{ flex: 1 }}>
        {children}
      </Words>
      <Words weight={600} color={accent}>
        {t.more}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  less: { paddingVertical: 10 },
});
