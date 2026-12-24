import Svg, { Circle, Path } from "react-native-svg";
import { useColors } from "../../state/theme";

const RADIUS = 12.5;
const LENGTH = 2 * Math.PI * RADIUS;

interface Props {
  done: number;
  planned: number;
  total: number;
  isComplete: boolean;
}

/** How much of a requirement is done, and lighter what is planned. The words beside it say it too. */
export function AmountRing({ done, planned, total, isComplete }: Props) {
  const { line, accent } = useColors();
  const ring = { cx: 16, cy: 16, r: RADIUS, fill: "none", strokeWidth: 5 };
  const arc = (credits: number) => ({
    ...ring,
    stroke: accent,
    strokeDasharray: [LENGTH * Math.min(1, credits / (total || 1)), LENGTH * 2],
    transform: "rotate(-90 16 16)",
  });
  return (
    <Svg width={32} height={32} viewBox="0 0 32 32">
      <Circle {...ring} stroke={line} />
      {planned > 0 && <Circle {...arc(done + planned)} strokeOpacity={0.45} />}
      {done > 0 && <Circle {...arc(done)} />}
      {isComplete && (
        <Path
          d="M11 16.5l3.5 3.5 7-7.5"
          fill="none"
          stroke={accent}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
}
