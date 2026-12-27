import type { Course } from "@uoplan/data";
import { courseSlug } from "@uoplan/data/words";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { titleIn } from "../../app/format.ts";
import { useLanguage } from "../../app/text.ts";
import css from "./Professor.module.css";

interface Props {
  course: Course;
  /** At the right of the name. */
  aside?: ReactNode;
  children?: ReactNode;
}

export const CourseCard = ({ course, aside, children }: Props) => (
  <article className={`card ${css.course}`}>
    <span className={css.names}>
      <span className="grow">
        {/* Covers the card, but not the buttons in it. */}
        <Link to="/explore/course/$course" params={{ course: courseSlug(course.code) }}>
          {course.code}
        </Link>
        <span className="mute">{titleIn(useLanguage(), course)}</span>
      </span>
      {aside}
    </span>
    {children}
  </article>
);
