import { Text } from "react-native";
import type { TextProps } from "react-native";
import { useColors } from "../state/theme";

type Weight = 400 | 500 | 600 | 700;

export const font = (weight: Weight = 400): string => `Figtree-${weight}`;

export interface WordsProps extends TextProps {
  size?: number;
  weight?: Weight;
  mute?: boolean;
  /** Instead of the usual colours. */
  color?: string;
  /** Height of a line, in font sizes. */
  line?: number;
  center?: boolean;
}

/** Text in the app's font. */
export function Words({
  size = 16,
  weight = 400,
  mute,
  color,
  line = 1.35,
  center,
  style,
  ...rest
}: WordsProps) {
  const colors = useColors();
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      style={[
        {
          color: color ?? (mute ? colors.mute : colors.ink),
          fontFamily: font(weight),
          fontSize: size,
          lineHeight: Math.round(size * line),
        },
        center && { textAlign: "center" },
        style,
      ]}
      {...rest}
    />
  );
}

/** `level` 1 is the screen's own title. */
export const Heading = ({ level = 2, ...rest }: WordsProps & { level?: 1 | 2 | 3 }) => (
  <Words
    accessibilityRole="header"
    weight={level === 3 ? 600 : 700}
    size={level === 1 ? 28 : level === 2 ? 20 : 16}
    line={level === 1 ? 1.15 : 1.25}
    {...rest}
  />
);
