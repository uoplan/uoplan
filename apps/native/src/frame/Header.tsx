import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openSheet } from "../state/overlay";
import { defineText, useText } from "../state/text";
import { useColors } from "../state/theme";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Logo } from "../ui/Logo";
import { Words } from "../ui/Words";
import { Menu } from "./Menu";

const text = defineText({
  en: { menu: "Menu", back: "Back" },
  fr: { menu: "Menu", back: "Retour" },
});

interface Props {
  /** Opened on top of another screen: a way back instead of the logo. */
  back?: boolean;
  /** Buttons beside the menu. */
  children?: ReactNode;
  /** Same background as a page that is one large card. */
  panel?: boolean;
}

/** The top of every screen. */
export function Header({ back, children, panel }: Props) {
  const t = useText(text);
  const colors = useColors();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <View
      style={[
        styles.bar,
        { paddingTop: top + 8, backgroundColor: panel ? colors.panel : colors.bg },
      ]}
    >
      {back ? (
        <Pressable accessibilityRole="button" onPress={goBack} style={styles.back}>
          <Icon name="left" color={colors.accent} />
          <Words weight={600} color={colors.accent}>
            {t.back}
          </Words>
        </Pressable>
      ) : (
        <Logo />
      )}
      <View style={styles.actions}>
        {children}
        <Button
          iconOnly
          icon="menu"
          iconSize={20}
          title={t.menu}
          onPress={() => openSheet(<Menu />)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  back: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, paddingRight: 12 },
  actions: { flexDirection: "row", gap: 8 },
});
