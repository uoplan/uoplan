import { useEffect } from "react";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, G, Path } from "react-native-svg";
import { useColors } from "../../state/theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** One for each course. */
const COLORS = ["#6f97f5", "#4fbf8b", "#f0935f", "#a47fe8", "#ecc04a", "#ee7fa6"];
const RADIUS = 50;
const PART = (2 * Math.PI * RADIUS) / 9;

/** The credits of a degree: some are done, and the rest is open. The tassel swings. */
export function Ring() {
  const { ink, line, panel } = useColors();
  const still = useReducedMotion();
  const swing = useSharedValue(-9);
  useEffect(() => {
    if (still) return;
    const half = { duration: 1600, easing: Easing.inOut(Easing.sin) };
    swing.value = withRepeat(withTiming(9, half), -1, true);
  }, [still, swing]);
  // The end of the tassel moves, as not every platform can rotate a path around a point.
  const tassel = useAnimatedProps(() => {
    const angle = (swing.value * Math.PI) / 180;
    return { d: `M87 54L${87 - 17 * Math.sin(angle)} ${54 + 17 * Math.cos(angle)}` };
  });
  const ring = { cx: 60, cy: 60, r: RADIUS, fill: "none", strokeWidth: 11 };
  const cap = {
    stroke: ink,
    strokeWidth: 4,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  return (
    <Svg width={136} height={136} viewBox="0 0 120 120" aria-hidden>
      <Circle {...ring} stroke={line} />
      {COLORS.map((color, i) => (
        <G key={color} transform={`rotate(${i * 40 - 83} 60 60)`}>
          <Circle
            {...ring}
            stroke={color}
            strokeLinecap="round"
            strokeDasharray={[PART - 16, 1000]}
          />
        </G>
      ))}
      <Path d="M60 42l27 12-27 12-27-12z" fill={panel} {...cap} />
      <Path d="M45 60v12c0 4 7 7 15 7s15-3 15-7V60" fill="none" {...cap} />
      <AnimatedPath animatedProps={tassel} fill="none" {...cap} />
    </Svg>
  );
}
