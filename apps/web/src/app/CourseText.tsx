import { Link } from "@tanstack/react-router";
import { normalizeCode } from "@uoplan/data";
import { courseSlug } from "@uoplan/data/words";
import { useData } from "./data.ts";

/** The school's own text, with the course codes in it as links. */
export function CourseText({ children }: { children: string }) {
  const data = useData();
  // Splitting by a group keeps the codes, at every second place.
  const parts = children.split(/\b([A-Z]{3,4} ?\d{4,5}[A-Z]?)\b/);
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const code = normalizeCode(part);
    const course = data?.course(code);
    if (!course) return code;
    return (
      <Link key={i} to="/explore/course/$course" params={{ course: courseSlug(course.code) }}>
        {code}
      </Link>
    );
  });
}
