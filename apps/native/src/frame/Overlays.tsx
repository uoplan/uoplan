import { useEffect } from "react";
import { Modal, Pressable, StyleSheet } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { closeSheet, say, useOverlay } from "../state/overlay";
import { planner, usePlanner } from "../state/planner";
import { defineText, useText } from "../state/text";
import { useColors } from "../state/theme";
import { Words } from "../ui/Words";

const text = defineText({
  en: {
    undo: "Undo",
    added: (code: string) => `Added ${code}`,
    removed: (code: string) => `Removed ${code}`,
    swapped: (code: string) => `Swapped for ${code}`,
    never: (code: string) => `${code} won’t be suggested`,
    cleared: () => "Timetable replaced",
  },
  fr: {
    undo: "Annuler",
    added: (code) => `${code} ajouté`,
    removed: (code) => `${code} retiré`,
    swapped: (code) => `Remplacé par ${code}`,
    never: (code) => `${code} ne sera plus suggéré`,
    cleared: () => "Horaire remplacé",
  },
});

/** The open sheet. One `Modal` for all, as iOS cannot replace one with another at once. */
export function OpenSheet() {
  const { shade } = useColors();
  const sheet = useOverlay((s) => s.sheet);
  return (
    <Modal
      transparent
      visible={sheet !== null}
      onRequestClose={closeSheet}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View
        entering={FadeIn.duration(200)}
        style={[StyleSheet.absoluteFill, { backgroundColor: shade }]}
      >
        {/* Readers have the close button. */}
        <Pressable accessible={false} style={{ flex: 1 }} onPress={closeSheet} />
      </Animated.View>
      {sheet}
    </Modal>
  );
}

/** Says what just happened, and takes it back if asked. */
export function Toast() {
  const t = useText(text);
  const colors = useColors();
  const undo = usePlanner((s) => s.undo);
  const message = useOverlay((s) => s.message);
  useEffect(() => {
    if (!undo && !message) return;
    const timer = setTimeout(() => {
      say(null);
      planner.forgetUndo();
    }, 6000);
    return () => clearTimeout(timer);
  }, [undo, message]);
  const words = message ?? (undo && t[undo.what](undo.course ?? ""));
  if (!words) return null;
  return (
    <Animated.View
      key={words}
      entering={FadeInDown.duration(280)}
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: colors.ink }]}
    >
      <Words weight={500} color={colors.panel} style={{ flexShrink: 1 }}>
        {words}
      </Words>
      {!message && (
        <Pressable
          accessibilityRole="button"
          onPress={() => void planner.undo()}
          style={styles.undo}
        >
          <Words weight={700} color={colors.panel} style={{ textDecorationLine: "underline" }}>
            {t.undo}
          </Words>
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    bottom: 14,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "92%",
    minHeight: 52,
    paddingHorizontal: 18,
    borderRadius: 26,
    boxShadow: "0 10px 30px rgba(0, 0, 0, 0.25)",
  },
  undo: { justifyContent: "center", minHeight: 44, marginRight: -12, paddingHorizontal: 12 },
});
