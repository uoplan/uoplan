import { nameIn, number, termName } from "@site/app/format";
import { clearFilters, GRADUATE, setFilters, usualCredits } from "@site/pages/courses/filters";
import type { Filters } from "@site/pages/courses/filters";
import type { SchoolData } from "@uoplan/data";
import { View } from "react-native";
import { school } from "../../state/data";
import { defineText, useLanguage, useText } from "../../state/text";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Choice } from "../../ui/Choice";
import { Picker } from "../../ui/Picker";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    subject: "Subject",
    allSubjects: "All subjects",
    level: "Level",
    any: "Any",
    taughtIn: "Taught in",
    either: "Either",
    english: "English",
    french: "French",
    term: "Offered in",
    credits: "Credits",
    sort: "Show first",
    match: "Best match",
    grades: "Highest grades",
    rating: "Best rated",
    clear: "Clear filters",
  },
  fr: {
    subject: "Matière",
    allSubjects: "Toutes les matières",
    level: "Niveau",
    any: "Tous",
    taughtIn: "Langue du cours",
    either: "Les deux",
    english: "Anglais",
    french: "Français",
    term: "Offert à la session",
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
}

export function FilterPanel({ data, filters, subject, onSubject }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const credits = usualCredits(data.courses.values(), 3);
  const subjects = data.index.subjects.filter((s) => s.courses.length > 0);
  return (
    <Card style={{ gap: 16 }}>
      <View style={{ gap: 6 }}>
        <Words weight={600}>{t.subject}</Words>
        <Picker
          look="field"
          label={t.subject}
          options={[
            ["", t.allSubjects],
            ...subjects.map((s) => [s.code, `${s.code}, ${nameIn(language, s)}`] as const),
          ]}
          value={subject ?? ""}
          onChoose={(value) => onSubject(value || undefined)}
        />
      </View>
      <Choice
        label={t.level}
        columns={3}
        options={[
          [undefined, t.any],
          ...[1, 2, 3, 4].map((n) => [n, `${n}000`] as const),
          [GRADUATE, `${GRADUATE}000+`],
        ]}
        value={filters.levels?.[0]}
        onChoose={(level) => setFilters({ levels: level === undefined ? undefined : [level] })}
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
        columns={2}
        options={[
          [undefined, t.any],
          ...data.index.terms.map((term) => [term.id, termName(language, term)] as const),
        ]}
        value={filters.term}
        onChoose={(term) => setFilters({ term })}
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
        title={t.clear}
        style={{ alignSelf: "flex-start" }}
        onPress={() => {
          clearFilters();
          onSubject();
        }}
      />
    </Card>
  );
}
