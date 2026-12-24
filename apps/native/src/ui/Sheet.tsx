import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { closeSheet } from "../state/overlay";
import { defineText, useText } from "../state/text";
import { useColors } from "../state/theme";
import { Button } from "./Button";
import { Heading, Words } from "./Words";

const text = defineText({ en: { close: "Close" }, fr: { close: "Fermer" } });

interface Props {
  title: string;
  /** One line under the title. */
  sub?: string;
  /** More of the head, below that line. */
  facts?: ReactNode;
  /** Background and text of the head, for a sheet about one course. */
  tint?: readonly [background: string, ink: string];
  children: ReactNode;
  /** As high as the screen allows, so that it does not jump while its content changes. */
  tall?: boolean;
}

/** What `openSheet` shows. It comes up from the bottom. */
export function Sheet({ title, sub, facts, tint, children, tall }: Props) {
  const t = useText(text);
  const colors = useColors();
  const [headColor, ink] = tint ?? [];
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.place}>
      <Animated.View
        entering={SlideInDown.duration(280)}
        accessibilityViewIsModal
        style={[styles.sheet, tall && styles.tall, { backgroundColor: colors.panel }]}
      >
        <View style={[styles.head, tint && styles.tinted, { backgroundColor: headColor }]}>
          <View style={styles.titles}>
            <Heading size={24} color={ink}>
              {title}
            </Heading>
            {sub ? (
              <Words mute color={ink}>
                {sub}
              </Words>
            ) : null}
            {facts}
          </View>
          <Button iconOnly icon="close" title={t.close} onPress={closeSheet} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.body, { paddingBottom: 22 + insets.bottom }]}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  place: {
    pointerEvents: "box-none",
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "90%",
    marginHorizontal: "auto",
    // The head and the list stay within the round corners.
    overflow: "hidden",
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
  },
  tall: { height: "90%" },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 24, paddingBottom: 18 },
  tinted: { marginBottom: 14 },
  titles: { flex: 1 },
  body: { gap: 16, paddingHorizontal: 24 },
});
