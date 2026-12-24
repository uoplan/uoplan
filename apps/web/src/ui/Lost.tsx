import type { ReactNode } from "react";
import css from "./Lost.module.css";

interface Props {
  /** One sentence. */
  title: string;
  /** What to do about it, in the same paragraph, with a link or button in it. */
  children: ReactNode;
  /** Whether this is all there is on the page. */
  isPage?: boolean;
  /** Only the words. */
  small?: boolean;
}

/** Classes of a week, as column, top and height, in the colours of courses. */
const CLASSES = [
  [0, 26, 92, 0],
  [0, 262, 70, 3],
  [1, 104, 116, 1],
  [2, -18, 82, 4],
  [2, 330, 92, 0],
  [3, -30, 76, 2],
  [3, 318, 118, 1],
  [4, 66, 84, 3],
  [5, 20, 70, 5],
  [5, 210, 126, 0],
] as const;

const COLUMN = 200;

/**
 * In place of what should have been here: a week in which one class has slipped out of
 * its place, with the words where it was.
 */
export function Lost({ title, children, isPage, small }: Props) {
  const Title = isPage ? "h1" : "h2";
  const Box = isPage ? "main" : "div";
  return (
    <Box role={isPage ? undefined : "alert"} className={small ? css.small : css.lost}>
      {!small && <Week />}
      <div className={css.words}>
        <Title>{title}</Title> <p>{children}</p>
      </div>
    </Box>
  );
}

const Week = () => (
  <svg
    aria-hidden="true"
    className={css.week}
    viewBox="0 0 1200 420"
    preserveAspectRatio="xMidYMid slice"
  >
    {[1, 2, 3, 4, 5].map((n) => (
      <path key={n} className={css.line} d={`M${n * COLUMN} 0V420`} />
    ))}
    {CLASSES.map(([column, top, height, color], i) => (
      <g key={i} className={css.class} style={{ animationDelay: `${i * -1.3}s` }}>
        <Block x={column * COLUMN + 10} y={top} height={height} color={color} />
      </g>
    ))}
    {/* The one that slipped hangs from its corner. */}
    <g className={css.slipped}>
      <Block x={4 * COLUMN + 34} y={214} height={104} color={2} />
    </g>
  </svg>
);

const Block = ({ x, y, height, color }: Record<"x" | "y" | "height" | "color", number>) => (
  <>
    <rect x={x} y={y} width={COLUMN - 20} height={height} rx="16" fill={`var(--c${color})`} />
    <g fill={`var(--c${color}-ink)`} opacity="0.3">
      <rect x={x + 16} y={y + 18} width="72" height="9" rx="4.5" />
      <rect x={x + 16} y={y + 36} width="46" height="7" rx="3.5" />
    </g>
  </>
);
