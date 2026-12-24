import { normalizeCode } from "@uoplan/data";
import { useData } from "../state/data";
import { openCourse } from "../state/links";
import { Link } from "./Link";
import { Words } from "./Words";
import type { WordsProps } from "./Words";

/** The school's own text, with the course codes in it as links. */
export function CourseText({
  children,
  ...rest
}: Omit<WordsProps, "children"> & { children: string }) {
  const data = useData();
  // Splitting by a group keeps the codes, at every second place.
  const parts = children.split(/\b([A-Z]{3,4} ?\d{4,5}[A-Z]?)\b/);
  return (
    <Words {...rest}>
      {parts.map((part, i) => {
        const course = i % 2 === 1 ? data?.course(normalizeCode(part)) : undefined;
        if (!course) return part;
        return (
          // oxlint-disable-next-line react/no-array-index-key -- a code can be there twice
          <Link key={i} size={rest.size} onPress={() => openCourse(course.code)}>
            {part}
          </Link>
        );
      })}
    </Words>
  );
}
