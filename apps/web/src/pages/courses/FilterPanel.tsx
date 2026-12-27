import type { SchoolData } from "@uoplan/data";
import { useMemo } from "react";
import { school } from "../../app/data.ts";
import { nameIn, number, termName } from "../../app/format.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Choice } from "../../ui/Choice.tsx";
import { Select } from "../../ui/Select.tsx";
import css from "./Courses.module.css";
import { clearFilters, GRADUATE, setFilters, usualCredits } from "./filters.ts";
import type { Filters } from "./filters.ts";

const text = defineText({
  en: {
    subject: "Subject",
    find: "Find a subject",
    none: "No subject has this name",
    allSubjects: "All subjects",
    level: "Level",
    any: "Any",
    taughtIn: "Taught in",
    either: "Either",
    english: "English",
    french: "French",
    term: "Offered in",
    where: "Where",
    online: "Online",
    credits: "Credits",
    sort: "Show first",
    match: "Best match",
    grades: "Highest grades",
    rating: "Best rated",
    clear: "Clear filters",
  },
  fr: {
    subject: "Matière",
    find: "Chercher une matière",
    none: "Aucune matière de ce nom",
    allSubjects: "Toutes les matières",
    level: "Niveau",
    any: "Tous",
    taughtIn: "Langue du cours",
    either: "Les deux",
    english: "Anglais",
    french: "Français",
    term: "Offert à la session",
    where: "Lieu",
    online: "En ligne",
    credits: "Crédits",
    sort: "Afficher d’abord",
    match: "Les plus pertinents",
    grades: "Meilleures notes",
    rating: "Mieux évalués",
    clear: "Effacer les filtres",
  },
});

interface Props {
  data: SchoolData;
  filters: Filters;
  subject: string | undefined;
  onSubject: (subject?: string) => void;
  onLevels: (levels: readonly number[]) => void;
  onClear: () => void;
}

export function FilterPanel({ data, filters, subject, onSubject, onLevels, onClear }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const credits = useMemo(() => usualCredits(data.courses.values(), 3), [data]);
  const { levels = [] } = filters;
  const subjects = data.index.subjects.filter((s) => s.courses.length > 0);
  return (
    <div className={`card ${css.panel}`}>
      <Select
        label={t.subject}
        search={{ label: t.find, none: t.none }}
        value={subject ?? ""}
        onChoose={(value) => onSubject(value || undefined)}
        options={[
          ["", t.allSubjects],
          ...subjects.map((s) => [s.code, `${s.code}, ${nameIn(language, s)}`] as const),
        ]}
      />
      <Choice
        label={t.level}
        columns={3}
        options={[
          [undefined, t.any],
          ...[1, 2, 3, 4].map((n) => [n, `${n}000`] as const),
          [GRADUATE, `${GRADUATE}000+`],
        ]}
        value={levels.length > 0 ? levels : undefined}
        onChoose={(level) =>
          onLevels(
            level === undefined
              ? []
              : levels.includes(level)
                ? levels.filter((other) => other !== level)
                : [...levels, level],
          )
        }
      />
      {school.has.languageTwins && (
        <Choice
          label={t.taughtIn}
          options={[
            [undefined, t.either],
            ["en", t.english],
            ["fr", t.french],
          ]}
          value={filters.language}
          onChoose={(chosen) => setFilters({ language: chosen })}
        />
      )}
      <Choice
        label={t.term}
        columns={Math.min(3, data.index.terms.length + 1)}
        options={[
          [undefined, t.any],
          ...data.index.terms.map((term) => [term.id, termName(language, term)] as const),
        ]}
        value={filters.term}
        onChoose={(term) => setFilters({ term })}
      />
      <Choice
        label={t.where}
        options={[
          [undefined, t.any],
          [true, t.online],
        ]}
        value={filters.online}
        onChoose={(online) => setFilters({ online })}
      />
      <Choice
        label={t.credits}
        options={[[undefined, t.any], ...credits.map((n) => [n, number(language, n, 2)] as const)]}
        value={filters.credits}
        onChoose={(chosen) => setFilters({ credits: chosen })}
      />
      {school.has.grades && (
        <Choice
          label={t.sort}
          options={[
            [undefined, t.match],
            ["grades", t.grades],
            ["rating", t.rating],
          ]}
          value={filters.sort}
          onChoose={(sort) => setFilters({ sort })}
        />
      )}
      <Button
        className={css.clear}
        onClick={() => {
          clearFilters();
          onClear();
        }}
      >
        {t.clear}
      </Button>
    </div>
  );
}
