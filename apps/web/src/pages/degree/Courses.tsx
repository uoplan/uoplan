/** Courses in the requirements of a degree: those that count already, and those to take. */

import { parseCode } from "@uoplan/data";
import type { CourseCode } from "@uoplan/data/schema";
import type { CourseStatus } from "@uoplan/degree";
import { courseSlug } from "@uoplan/data/words";
import { Link } from "@tanstack/react-router";
import { Fragment, useState } from "react";
import type { ReactNode } from "react";
import { useData } from "../../app/data.ts";
import { codeIn } from "../../app/degree.ts";
import { titleIn } from "../../app/format.ts";
import { usePlanner } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Fold } from "../../ui/Fold.tsx";
import { Icon } from "../../ui/Icon.tsx";
import css from "./Courses.module.css";

const text = defineText({
  en: {
    done: "Done",
    planned: "Planned",
    or: "or",
    hint: "Click to count it elsewhere",
    move: (code: string) => `Count ${code} toward something else`,
  },
  fr: {
    done: "Réussi",
    planned: "Prévu",
    or: "ou",
    hint: "Cliquez pour le compter ailleurs",
    move: (code) => `Compter ${code} ailleurs`,
  },
});

/** Credits a transcript gives without a course ("OPT 1XXX") have no page. */
export const CourseLink = ({ code, className }: { code: string; className?: string }) =>
  parseCode(code) ? (
    <Link to="/explore/course/$course" params={{ course: courseSlug(code) }} className={className}>
      {code}
    </Link>
  ) : (
    <span className={className}>{code}</span>
  );

/** The places a course can be moved to, which unfold under the courses. */
export type Mover = (code: string, close: () => void) => ReactNode;

interface TakenProps {
  courses: readonly { code: CourseCode; status?: CourseStatus }[];
  mover?: Mover;
}

/** Passed or planned: only the codes, as nothing has to be done about them. */
export function Taken({ courses, mover }: TakenProps) {
  const t = useText(text);
  const [moving, setMoving] = useState<string | null>(null);
  if (courses.length === 0) return null;
  return (
    <div>
      <ul className={css.taken}>
        {courses.map(({ code, status = "done" }, i) => {
          const inside = (
            <>
              <Icon name={status === "done" ? "check" : "calendar"} size={15} />
              {code}
            </>
          );
          return (
            <li key={`${code} ${i}`} data-status={status}>
              {mover ? (
                <button
                  type="button"
                  aria-label={t.move(code)}
                  aria-expanded={moving === code}
                  title={`${t[status]}. ${t.hint}`}
                  onClick={() => setMoving(moving === code ? null : code)}
                >
                  {inside}
                </button>
              ) : (
                <span title={t[status]}>{inside}</span>
              )}
            </li>
          );
        })}
      </ul>
      <Fold open={moving !== null}>
        {moving !== null && mover?.(moving, () => setMoving(null))}
      </Fold>
    </div>
  );
}

/** Each is a course, or several of which one is enough. */
export function ToTake({ choices }: { choices: readonly (readonly CourseCode[])[] }) {
  const t = useText(text);
  const data = useData();
  const language = useLanguage();
  const wanted = usePlanner((s) => s.preferences.language) ?? language;
  if (choices.length === 0) return null;
  const inWanted = (code: CourseCode) => (data ? codeIn(data, code, wanted) : code);
  const shown = choices.map((codes) => [...new Set(codes.map(inWanted))]);
  return (
    <ul className={css.tiles}>
      {shown.map((codes) =>
        codes.length === 1 && parseCode(codes[0]) ? (
          <li key={codes[0]}>
            <Link
              to="/explore/course/$course"
              params={{ course: courseSlug(codes[0]) }}
              className={css.tile}
            >
              <b>{codes[0]}</b>
              <span>{titleIn(language, data?.course(codes[0]) ?? { title: "" })}</span>
            </Link>
          </li>
        ) : (
          <li key={codes.join()} className={css.tile}>
            <span className={css.either}>
              {codes.map((code, i) => (
                <Fragment key={code}>
                  {i > 0 && ` ${t.or} `}
                  <CourseLink code={code} />
                </Fragment>
              ))}
            </span>
          </li>
        ),
      )}
    </ul>
  );
}
