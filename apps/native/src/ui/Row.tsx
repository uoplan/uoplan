import { Pressable, StyleSheet, View } from "react-native";
import type { PressableProps } from "react-native";
import type { ReactNode } from "react";
import { useColors } from "../state/theme";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { Words } from "./Words";

interface Props extends Omit<PressableProps, "children" | "style"> {
  /** On the left. */
  icon?: IconName;
  title: string;
  sub?: string;
  /** On the right: an icon that says what a press does. */
  action?: IconName;
  /** On the page itself, where a white row needs no outline. */
  raised?: boolean;
  /** More below the words. */
  children?: ReactNode;
}

/** A wide button with a line of explanation. */
export function Row({ icon, title, sub, action, raised, children, disabled, ...rest }: Props) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? colors.bg : colors.panel,
          borderColor: raised && !pressed ? "transparent" : colors.line,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          opacity: disabled ? 0.6 : 1,
        },
      ]}
      {...rest}
    >
      {icon && <Icon name={icon} size={22} color={colors.accent} />}
      <View style={styles.words}>
        <Words weight={600}>{title}</Words>
        {sub ? (
          <Words size={15} mute>
            {sub}
          </Words>
        ) : null}
        {children}
      </View>
      {action && <Icon name={action} color={colors.accent} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 57,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 14,
  },
  words: { flex: 1 },
});
