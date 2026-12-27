import type { CourseFilter, Need } from "@uoplan/degree";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { number } from "../../app/format.ts";
import { defineText, plural, useLanguage, useText } from "../../app/text.ts";
import { Fold } from "../../ui/Fold.tsx";
import { Icon } from "../../ui/Icon.tsx";
import { levelAddress } from "../courses/filters.ts";
import { ToTake } from "./Courses.tsx";
import css from "./Requirements.module.css";

const text = defineText({
  en: {
    credit: "credit",
    credits: "credits",
    from: (n: string, credits: string) => `${n} ${credits} from these`,
    all: (n: number) => `Show all ${n} courses`,
    fewer: "Show fewer",
    browse: "Browse courses",
    subject: (code: string) => `Browse ${code} courses`,
    approval: "The catalogue does not say exactly which courses count. Ask your faculty.",
  },
  fr: {
    credit: "crédit",
    credits: "crédits",
    from: (n, credits) => `${n} ${credits} parmi ceux-ci`,
    all: (n) => `Afficher les ${n} cours`,
    fewer: "En afficher moins",
    browse: "Parcourir les cours",
    subject: (code) => `Parcourir les cours ${code}`,
    approval: "L’annuaire ne dit pas exactement quels cours comptent. Demandez à votre faculté.",
  },
});

/** The same list can be asked for twice, for 3 credits each time. */
function listsIn(needs: readonly Need[]): Pick<Need, "credits" | "courses">[] {
  const lists = new Map<string, Pick<Need, "credits" | "courses">>();
  for (const { courses, filters, credits } of needs) {
    if (courses.length === 0 || (courses.length === 1 && filters.length === 0)) continue;
    const key = courses.join();
    lists.set(key, { courses, credits: credits + (lists.get(key)?.credits ?? 0) });
  }
  return [...lists.values()];
}

/** The levels that all of these ask for, of one subject or of any. Nothing when some take every level. */
function levelsOf(filters: readonly CourseFilter[], subject?: string): string | undefined {
  const asked = filters.flatMap(({ subjects, levels }) =>
    subjects
      ? subjects.filter((s) => !subject || s.subject === subject).map((s) => s.levels ?? levels)
      : subject
        ? []
        : [levels],
  );
  if (asked.some((levels) => !levels)) return undefined;
  return levelAddress(asked.flatMap((levels) => levels ?? []).map((level) => level / 1000));
}

/** The courses that could still fill a requirement, and where to look for others. */
export function CourseNeeds({ needs }: { needs: readonly Need[] }) {
  const t = useText(text);
  const singles = needs.filter((n) => n.courses.length === 1 && n.filters.length === 0);
  const filters = needs.flatMap((need) => need.filters);
  const subjects = new Set(filters.flatMap((f) => f.subjects?.map((s) => s.subject) ?? []));
  return (
    <>
      <ToTake choices={[...new Set(singles.map((need) => need.courses[0]))].map((c) => [c])} />
      {listsIn(needs).map((list) => (
        <CourseList key={list.courses.join()} {...list} />
      ))}
      {filters.some((f) => f.approval) && <p className="mute small">{t.approval}</p>}
      {filters.length > 0 && (
        <p className={css.links}>
          {subjects.size > 0 && subjects.size <= 8 ? (
            [...subjects].map((subject) => (
              <Link
                key={subject}
                to="/explore"
                search={{ subject, level: levelsOf(filters, subject) }}
              >
                {t.subject(subject)}
                <Icon name="right" size={14} />
              </Link>
            ))
          ) : (
            <Link to="/explore" search={{ level: levelsOf(filters) }}>
              {t.browse}
              <Icon name="right" size={14} />
            </Link>
          )}
        </p>
      )}
    </>
  );
}

const FEW = 6;

function CourseList({ courses, credits }: Pick<Need, "credits" | "courses">) {
  const t = useText(text);
  const language = useLanguage();
  const [showsAll, setShowsAll] = useState(false);
  const choices = courses.map((code) => [code]);
  // Nobody wants to press a button for the last two.
  const first = choices.length <= FEW + 2 ? choices.length : FEW;
  return (
    <div className={css.list}>
      {credits > 0 && (
        <p className="mute small">
          {t.from(number(language, credits, 2), plural(language, credits, t.credit, t.credits))}
        </p>
      )}
      <ToTake choices={choices.slice(0, first)} />
      {first < choices.length && (
        <>
          <Fold open={showsAll} gap="6px">
            <ToTake choices={choices.slice(first)} />
          </Fold>
          <button
            type="button"
            className={css.all}
            aria-expanded={showsAll}
            onClick={() => setShowsAll(!showsAll)}
          >
            {showsAll ? t.fewer : t.all(choices.length)}
          </button>
        </>
      )}
    </div>
  );
}
