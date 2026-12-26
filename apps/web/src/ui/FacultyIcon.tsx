import type { Course } from "@uoplan/data";
import type { CSSProperties } from "react";
import { useId } from "react";
import { useData } from "../app/data.ts";
import css from "./FacultyIcon.module.css";

interface Drawing {
  /** One of the colours that courses have. */
  color: number;
  shapes?: string;
  lines?: string;
  /** Left out of the shapes, so that what is behind them shows. */
  cuts?: string;
}

const DRAWINGS = {
  arts: {
    color: 5,
    shapes:
      "M8 40c2-1.500 1.500-4 2-6.500.8-3.800 4.500-5 7.300-3 2.900 2.100 2.700 6.300-.3 8.300-2.700 1.800-6 1.900-9 1.200zM17 29.500L35 8.500c1.500-1.800 3.800-1.800 5-.5 1.400 1.500 1 3.300-.5 4.700L20.500 32.500z",
    lines: "M27 40c3-4 5 1.500 8-1 2-1.700 3-2 5-1",
  },
  engineering: {
    color: 0,
    shapes: "M4 27c5-2 8.500-6.500 11-14 3.500 14 14.500 14 18 0 2.500 7.500 6 12 11 14v7H4z",
    lines: "M15 9v32M33 9v32M3 41.500c3-2 5-2 8 0M20 41.500c3-2 5-2 8 0M37 41.500c3-2 5-2 8 0",
    cuts: "M21 28v2.500M27 28v2.500M9 28.500v2M39 28.500v2",
  },
  science: {
    color: 1,
    shapes:
      "M12 24h24v12c0 3-2 5-5 5H17c-3 0-5-2-5-5zM24 14.500c-.5-5 4-8.500 11-8.500-.3 5.500-4.500 9-11 8.500zM24 20.500c.3-4-3.500-7-9.500-6.500.5 4.500 4 7 9.500 6.500z",
    lines: "M9.500 24h29M24 24V13",
    cuts: "M15 32c3.500-1.500 5.500 1.500 9 0s5.500-1.500 9 0",
  },
  law: {
    color: 7,
    shapes: "M13.500 16.500L24.800 7.500 33 18 21.700 27z",
    lines: "M11.500 14l12.500 15.500M22.500 5L35 20.500M28 23l14 15.500M6 41h21M10 35.500h13",
  },
  health: {
    color: 2,
    shapes: "M38 18.500a5 5 0 100 10 5 5 0 000-10z",
    lines:
      "M14.500 7.500H11V17c0 5.200 3.800 8.500 8.500 8.500S28 22.200 28 17V7.500h-3.500M19.500 25.500V31c0 5.500 3.700 9.500 9 9.500s9.500-4 9.500-9.500v-2.500",
  },
  medicine: {
    color: 2,
    shapes:
      "M24 41C12 33 6 27 6 19 6 12.500 10.500 8.500 15.500 8.500c3.700 0 6.700 2 8.500 5.300 1.800-3.300 4.800-5.300 8.500-5.300 5 0 9.500 4 9.500 10.500 0 8-6 14-18 22z",
    cuts: "M24 18.500v11M18.500 24h11",
  },
  education: {
    color: 4,
    shapes:
      "M24 13.500c-4-4-10-5-17-4.500v27c7-.5 13 .5 17 4.500 4-4 10-5 17-4.500V9c-7-.5-13 .5-17 4.500z",
    cuts: "M24 15v24M12.500 18c2.300 0 4 .3 6 1M12.500 25.500c2.300 0 4 .3 6 1M35.500 18c-2.300 0-4 .3-6 1M35.500 25.500c-2.300 0-4 .3-6 1",
  },
  social: {
    color: 3,
    shapes:
      "M17 9a6 6 0 100 12 6 6 0 000-12zM34 13a5 5 0 100 10 5 5 0 000-10zM6 39c0-7.500 4.500-11.500 11-11.500S28 31.500 28 39zM34 39h9c0-6.500-3.500-10-9-10-1 0-1.500 0-2 .2 1.500 2.800 2 6 2 9.800z",
  },
  business: {
    color: 6,
    shapes:
      "M10 15.500h28c2.500 0 4 1.500 4 4V36c0 2.500-1.500 4-4 4H10c-2.500 0-4-1.500-4-4V19.500c0-2.500 1.500-4 4-4z",
    lines: "M17.500 14v-3c0-2 1-3 3-3h7c2 0 3 1 3 3v3",
    cuts: "M4 24.500c6 3 13 4 20 4s14-1 20-4M24 27v5",
  },
  university: {
    color: 7,
    shapes: "M24 7L42 17H6z",
    lines: "M12 23.500v9M24 23.500v9M36 23.500v9M7 40h34",
  },
} satisfies Record<string, Drawing>;

/** What a faculty is about, from its address. The first that fits. */
const KINDS: [RegExp, keyof typeof DRAWINGS][] = [
  [/engineering/, "engineering"],
  [/law/, "law"],
  [/health/, "health"],
  [/medicine/, "medicine"],
  [/education/, "education"],
  [/management|business/, "business"],
  [/^arts/, "arts"],
  [/social|public/, "social"],
  [/science/, "science"],
];

const drawingOf = (faculty: string): Drawing =>
  DRAWINGS[KINDS.find(([about]) => about.test(faculty))?.[1] ?? "university"];

/** The class with the colours of a faculty, for something with its name. */
export const colorOf = (faculty: string) => `color-${drawingOf(faculty).color}`;

/** For an element with the class `toned`. */
export const toneOf = (faculty: string) =>
  ({ "--tone": `var(--mark${drawingOf(faculty).color})` }) as CSSProperties;

/** A small hint of which faculty something is of, for the corner of its card or page. */
export function FacultyIcon({ faculty, large }: { faculty: string; large?: boolean }) {
  const id = useId();
  const { color, shapes, lines, cuts } = drawingOf(faculty);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className={css.icon}
      data-color={color}
      data-large={large}
    >
      {cuts && (
        <mask id={id} maskUnits="userSpaceOnUse" width="48" height="48">
          <path d="M0 0h48v48H0z" fill="#fff" />
          <path d={cuts} fill="none" stroke="#000" strokeWidth="3" />
        </mask>
      )}
      <g mask={cuts && `url(#${id})`}>
        {lines && <path d={lines} fill="none" strokeWidth="4" />}
        {shapes && <path d={shapes} strokeWidth="2.400" />}
      </g>
    </svg>
  );
}

/** The faculty that teaches a course, or nothing while that is not known. */
export function useFacultyOf(course: Course): string {
  const data = useData();
  const faculty = data?.subjects.get(course.subject)?.faculty ?? null;
  return (faculty !== null && data?.index.faculties[faculty]?.slug) || "";
}

export const CourseIcon = ({ course }: { course: Course }) => (
  <FacultyIcon faculty={useFacultyOf(course)} />
);
