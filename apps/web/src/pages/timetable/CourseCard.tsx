import { CoursePanel } from "./CoursePanel.tsx";
import type { CourseSide } from "./side.ts";
import { SwapPanel } from "./SwapPanel.tsx";

/** The course that is open: its sections, or what could take its place. */
export function CourseCard({ side: { show, code } }: { side: CourseSide }) {
  return show === "swap" ? (
    <SwapPanel key={code} code={code} />
  ) : (
    <CoursePanel key={code} code={code} />
  );
}
