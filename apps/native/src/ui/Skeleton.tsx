import { useEffect } from "react";
import type { DimensionValue } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useColors } from "../state/theme";

/** Stands in for something that is still loading, at its real size. */
export function Skeleton({ width = "100%", height }: { width?: DimensionValue; height: number }) {
  const { faint } = useColors();
  const still = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!still) opacity.value = withRepeat(withTiming(0.45, { duration: 800 }), -1, true);
  }, [still, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      aria-hidden
      style={[{ width, height, borderRadius: 10, backgroundColor: faint }, style]}
    />
  );
}
