import { Pressable, View } from "react-native";
import type { PressableProps } from "react-native";
import { useColors } from "../state/theme";
import { Icon } from "./Icon";
import { Words } from "./Words";

interface Props extends Omit<PressableProps, "children" | "style"> {
  title: string;
  isOpen: boolean;
  mute?: boolean;
}

/** Words with an arrow, which show more below them. */
export function Toggle({ title, isOpen, mute, ...rest }: Props) {
  const colors = useColors();
  const color = mute ? colors.mute : colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: isOpen }}
      style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44 }}
      {...rest}
    >
      <Words size={mute ? 15 : 16} weight={mute ? 400 : 600} color={color}>
        {title}
      </Words>
      <View style={isOpen && { transform: [{ rotate: "180deg" }] }}>
        <Icon name="down" size={16} color={color} />
      </View>
    </Pressable>
  );
}
