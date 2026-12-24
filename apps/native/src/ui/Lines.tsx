import { Children } from "react";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useColors } from "../state/theme";

/** One under the other, with a line between them. */
export function Lines({ children }: { children: ReactNode }) {
  const { line } = useColors();
  return (
    <View>
      {Children.toArray(children).map((child, i, all) => (
        <View
          // oxlint-disable-next-line react/no-array-index-key -- `toArray` keeps their own keys
          key={i}
          style={{
            paddingTop: i > 0 ? 12 : 0,
            paddingBottom: i < all.length - 1 ? 12 : 0,
            borderTopWidth: i > 0 ? 1 : 0,
            borderColor: line,
          }}
        >
          {child}
        </View>
      ))}
    </View>
  );
}
