import type { Need } from "@uoplan/degree";
import { Link } from "@tanstack/react-router";
import { useSwap } from "../../app/motion.ts";
import { defineText, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { CourseLine } from "./CourseLine.tsx";
import css from "./Requirements.module.css";

const text = defineText({
  en: {
    all: (n: number) => `Show all ${n} courses`,
    browse: "Browse courses",
    subject: (code: string) => `Browse ${code} courses`,
    approval: "The catalogue does not say exactly which courses count. Ask your faculty.",
  },
  fr: {
    all: (n) => `Afficher les ${n} cours`,
    browse: "Parcourir les cours",
    subject: (code) => `Parcourir les cours ${code}`,
    approval: "L’annuaire ne dit pas exactement quels cours comptent. Demandez à votre faculté.",
  },
});

/** The courses that could still fill a requirement, and where to look for others. */
export function CourseNeeds({ needs }: { needs: readonly Need[] }) {
  const t = useText(text);
  const [showsAll, setShowsAll] = useSwap(false);
  const codes = [...new Set(needs.flatMap((need) => need.courses))];
  const shown = showsAll || codes.length <= 14 ? codes : codes.slice(0, 12);

  const filters = needs.flatMap((need) => need.filters);
  const subjects = new Set(filters.flatMap((f) => f.subjects?.map((s) => s.subject) ?? []));
  return (
    <>
      {codes.length > 0 && (
        <ul className={css.courses}>
          {shown.map((code) => (
            <CourseLine key={code} codes={[code]} />
          ))}
        </ul>
      )}
      {shown.length < codes.length && (
        <Button className={css.all} onClick={() => setShowsAll(true)}>
          {t.all(codes.length)}
        </Button>
      )}
      {filters.some((f) => f.approval) && <p className="mute small">{t.approval}</p>}
      {filters.length > 0 && (
        <p className={css.links}>
          {subjects.size > 0 && subjects.size <= 8 ? (
            [...subjects].map((subject) => (
              <Link key={subject} to="/explore" search={{ subject }}>
                {t.subject(subject)}
              </Link>
            ))
          ) : (
            <Link to="/explore">{t.browse}</Link>
          )}
        </p>
      )}
    </>
  );
}
