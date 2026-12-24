import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useColors } from "../state/theme";

const PATHS = {
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  down: "M6 9l6 6 6-6",
  degree: "M2 9l10-5 10 5-10 5zM6 11.5V16c3 2.5 9 2.5 12 0v-4.5",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5",
  swap: "M8 4L4 8l4 4M4 8h13M16 12l4 4-4 4M20 16H7",
  tune: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  upload: "M12 15V4M7 9l5-5 5 5M4 16v4h16v-4",
  download: "M12 4v11M7 10l5 5 5-5M4 20h16",
  bell: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4",
  menu: "M4 7h16M4 12h16M4 17h16",
  sun: "M12 4V2M12 22v-2M4 12H2M22 12h-2M6 6L4.7 4.7M19.3 19.3L18 18M18 6l1.3-1.3M4.7 19.3L6 18M12 8a4 4 0 100 8 4 4 0 000-8",
  moon: "M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  book: "M4 5h6a2 2 0 012 2v13a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v13a2 2 0 012-2h6z",
  link: "M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1",
  check: "M5 12l5 5 9-10",
  edit: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  warning: "M12 4l9 16H3zM12 10v4M12 17v.5",
  pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
} as const;

export type IconName = keyof typeof PATHS;

interface Props {
  name: IconName;
  size?: number;
  color?: ColorValue;
}

/** Always beside words or inside a labelled button, so readers skip it. */
export function Icon({ name, size = 18, color }: Props) {
  const { ink } = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path
        d={PATHS[name]}
        stroke={color ?? ink}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
