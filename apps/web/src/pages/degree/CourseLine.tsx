import { parseCode } from "@uoplan/data";
import type { CourseStatus } from "@uoplan/degree";
import { courseSlug } from "@uoplan/data/words";
import { Link } from "@tanstack/react-router";
import { Fragment } from "react";
import { useData } from "../../app/data.ts";
import { defineText, useText } from "../../app/text.ts";
import { IconButton } from "../../ui/Button.tsx";
import { Icon } from "../../ui/Icon.tsx";
import css from "./CourseLine.module.css";

const text = defineText({
  en: {
    done: "Done",
    planned: "Planned",
    or: "or",
    move: (code: string) => `Count ${code} toward something else`,
  },
  fr: {
    done: "Réussi",
    planned: "Prévu",
    or: "ou",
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

interface Props {
  /** Several when one of them is enough. */
  codes: readonly string[];
  status?: CourseStatus;
  onMove?: (code: string) => void;
}

export function CourseLine({ codes, status, onMove }: Props) {
  const t = useText(text);
  const data = useData();
  return (
    <li className={css.line} data-status={status}>
      {status && <Icon name={status === "done" ? "check" : "calendar"} size={16} />}
      <span className="grow">
        {codes.map((code, i) => (
          <Fragment key={code}>
            {i > 0 && ` ${t.or} `}
            <CourseLink code={code} className={css.code} />
          </Fragment>
        ))}
        {codes.length === 1 && <span className={css.title}>{data?.course(codes[0])?.title}</span>}
      </span>
      {status && <span className={css.status}>{t[status]}</span>}
      {status && onMove && (
        <IconButton
          icon="swap"
          look="quiet"
          label={t.move(codes[0])}
          onClick={() => onMove(codes[0])}
        />
      )}
    </li>
  );
}
