import { Pressable, StyleSheet } from "react-native";
import type { PressableProps, StyleProp, ViewStyle } from "react-native";
import { useColors } from "../state/theme";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { Words } from "./Words";

export interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  /**
   * - `primary`: the one thing to do here
   * - `plain`: the usual button
   * - `quiet`: no outline, for lesser actions
   */
  look?: "primary" | "plain" | "quiet";
  icon?: IconName;
  /** For a button that switches something on. */
  pressed?: boolean;
  /** Only an icon is shown; the title is read out. */
  iconOnly?: boolean;
  iconSize?: number;
  title: string;
  /** Of the words, instead of the usual one. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  look = "plain",
  icon,
  pressed,
  iconOnly,
  iconSize = 18,
  title,
  color: ownColor,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const colors = useColors();
  const filled = look === "primary";
  const quiet = look === "quiet";
  const color =
    ownColor ?? (filled ? colors.onAccent : quiet || pressed ? colors.accent : colors.ink);
  const background = (held: boolean) => {
    if (filled) return colors.accent;
    if (pressed) return colors.soft;
    if (held) return quiet ? colors.faint : colors.bg;
    return quiet ? undefined : colors.panel;
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled === true, selected: pressed }}
      disabled={disabled}
      style={(state) => [
        styles.button,
        iconOnly && styles.square,
        {
          backgroundColor: background(state.pressed),
          borderColor: filled || quiet || pressed ? "transparent" : colors.line,
          opacity: disabled ? 0.45 : 1,
          transform: [{ scale: state.pressed ? 0.97 : 1 }],
        },
        style,
      ]}
      {...rest}
    >
      {icon && <Icon name={icon} size={iconSize} color={color} />}
      {!iconOnly && (
        <Words weight={600} line={1.2} color={color} center style={styles.title}>
          {title}
        </Words>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 14,
  },
  square: { width: 44, paddingHorizontal: 0 },
  title: { flexShrink: 1 },
});
