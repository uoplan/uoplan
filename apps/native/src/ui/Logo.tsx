import Svg, { Circle, G, Path } from "react-native-svg";

const BLOCKS = [
  ["M19.01 9.9L20.99 9.9L23.98 16.1L16.02 16.1z", "#FFB92E"],
  ["M14.09 20.1L20.1 20.1L20.1 25.7L11.38 25.7z", "#FF7A59"],
  ["M24.3 20.1L25.91 20.1L28.62 25.7L24.3 25.7z", "#4C7DFF"],
  ["M9.45 29.7L13.6 29.7L13.6 35.6L6.59 35.6z", "#4C7DFF"],
  ["M17.8 29.7L24.3 29.7L24.3 35.6L17.8 35.6z", "#2DBE8B"],
  ["M28.5 29.7L30.55 29.7L33.41 35.6L28.5 35.6z", "#F582BE"],
] as const;

/** A party hat built from the blocks of a timetable. */
export const Logo = ({ size = 42 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
    <G transform="rotate(12 20 22)" strokeWidth={3.2} strokeLinejoin="round">
      {BLOCKS.map(([shape, color]) => (
        <Path key={shape} d={shape} fill={color} stroke={color} />
      ))}
      <Circle cx={20} cy={5} r={3.8} fill="#FF7A59" />
    </G>
  </Svg>
);
