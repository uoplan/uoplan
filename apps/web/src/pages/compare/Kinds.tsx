import { Link } from "@tanstack/react-router";
import { defineText, useText } from "../../app/text.ts";
import { BackLink } from "../../ui/BackLink.tsx";
import css from "./Compare.module.css";
import { WHATS } from "./what.ts";
import type { What } from "./what.ts";

const text = defineText<{ back: string; kinds: string } & Record<What, string>>({
  en: {
    back: "Courses",
    kinds: "What to compare",
    courses: "Courses",
    professors: "Professors",
    disciplines: "Subjects",
    faculties: "Faculties",
  },
  fr: {
    back: "Cours",
    kinds: "Que comparer",
    courses: "Cours",
    professors: "Professeurs",
    disciplines: "Matières",
    faculties: "Facultés",
  },
});

/** The way back, and the other kinds of things that can be compared. */
export function Kinds({ what }: { what: What }) {
  const t = useText(text);
  return (
    <div className={css.top}>
      <BackLink to="/explore">{t.back}</BackLink>
      <nav aria-label={t.kinds}>
        {WHATS.map((kind) => (
          <Link
            key={kind}
            to="/explore/compare/$what"
            params={{ what: kind }}
            aria-current={kind === what ? "page" : undefined}
          >
            {t[kind]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
