import { View } from "react-native";
import type { ViewProps } from "react-native";
import { useColors } from "../state/theme";

export const Card = ({ style, ...rest }: ViewProps) => {
  const { panel } = useColors();
  return (
    <View
      style={[{ gap: 12, padding: 18, borderRadius: 20, backgroundColor: panel }, style]}
      {...rest}
    />
  );
};
