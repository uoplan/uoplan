import { classType } from "@site/app/classTypes";
import { rating, termName } from "@site/app/format";
import { listOf, patternText } from "@site/app/patterns";
import { personSlug } from "@site/app/professors";
import { sectionTimes } from "@site/app/sections";
import { sectionRows } from "@site/pages/course/sectionRows";
import type { SectionRow } from "@site/pages/course/sectionRows";
import type { Course } from "@uoplan/data";
import type { People, Section, Term } from "@uoplan/data/schema";
import { termOf } from "@uoplan/data/term";
import { patternOf } from "@uoplan/planner";
import { useState } from "react";
import { View } from "react-native";
import { useData, useLoaded } from "../../state/data";
import { openProfessor } from "../../state/links";
import { usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { Card } from "../../ui/Card";
import { Failed } from "../../ui/Failed";
import { Lines } from "../../ui/Lines";
import { Link } from "../../ui/Link";
import { Picker } from "../../ui/Picker";
import { ShowMore } from "../../ui/ShowMore";
import { Skeleton } from "../../ui/Skeleton";
import { Status } from "../../ui/Status";
import { Heading, Words } from "../../ui/Words";

const text = defineText({
  en: {
    title: "Sections",
    titleOf: (term: string) => `${term} sections`,
    term: "Term",
    section: (id: string) => `Section ${id}`,
    rated: (stars: string) => `rated ${stars} / 5`,
    likely: "Often taught by",
    nobody: "Professor not announced",
    choices: (count: number) => `${count} times to choose from`,
  },
  fr: {
    title: "Sections",
    titleOf: (term) => `Sections, ${term.toLowerCase()}`,
    term: "Session",
    section: (id) => `Section ${id}`,
    rated: (stars) => `évaluation de ${stars} / 5`,
    likely: "Souvent donné par",
    nobody: "Professeur non annoncé",
    choices: (count) => `${count} plages au choix`,
  },
});

/** The sections of a term the course is given in, first the term being planned. */
export function SectionsCard({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const planned = usePlanner((s) => s.term);
  const [chosen, setChosen] = useState<string>();
  const usual = planned && course.terms.includes(planned) ? planned : course.terms[0];
  const id = chosen ?? usual;
  const term = data?.term(id);
  const terms = course.terms.flatMap((option) => data?.term(option) ?? []);
  const { value, failed, retry } = useLoaded(`${course.code} ${id}`, (d) =>
    d.sections(id, course.subject),
  );
  if (failed) return <Failed retry={retry} />;
  const list = sectionRows(value?.courses.find((c) => c.code === course.code)?.sections ?? []);
  return (
    <Card>
      <View>
        <Heading>
          {terms.length === 1 && term ? t.titleOf(termName(language, term)) : t.title}
        </Heading>
        {terms.length > 1 && (
          <Picker
            label={t.term}
            options={terms.map((option) => [option.id, termName(language, option)] as const)}
            value={id}
            onChoose={setChosen}
          />
        )}
      </View>
      {value && term ? (
        <ShowMore key={id} total={list.length} step={6}>
          {(shown) => (
            <Lines>
              {list.slice(0, shown).map((row) => (
                <SectionLine
                  key={row.main.id}
                  row={row}
                  people={value.people}
                  term={termOf(term, course.code)}
                />
              ))}
            </Lines>
          )}
        </ShowMore>
      ) : (
        <Skeleton height={180} />
      )}
    </Card>
  );
}

interface RowProps {
  row: SectionRow;
  people: People;
  term: Term;
}

function SectionLine({ row: { main, others }, people, term }: RowProps) {
  const t = useText(text);
  const language = useLanguage();
  const professors = (main.professors ?? main.likely ?? []).filter((ref) => people[ref]);
  const times = (section: Section) => {
    const [first] = section.meetings;
    const often = first && patternText(language, patternOf(term, first));
    return [sectionTimes(language, section), often].filter(Boolean).join(", ");
  };
  const about = [t.section(main.id), main.rating && t.rated(rating(language, main.rating))];
  return (
    <View style={{ gap: 2 }}>
      <Words weight={600}>{times(main)}</Words>
      <Words>
        {professors.length === 0 && t.nobody}
        {!main.professors && professors.length > 0 && `${t.likely} `}
        {professors.map((ref, i) => (
          <Words key={ref}>
            {i > 0 && ", "}
            <Link onPress={() => openProfessor(personSlug(people[ref]))}>{people[ref][0]}</Link>
          </Words>
        ))}
      </Words>
      {main.topic && <Words>{main.topic}</Words>}
      {main.note && (
        <Words size={14} mute numberOfLines={3}>
          {main.note}
        </Words>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Words size={14} mute>
          {about.filter(Boolean).join(", ")}
        </Words>
        {main.status && <Status status={main.status} />}
      </View>
      {others.map(({ type, choices }) => {
        // Labs at the same time in different rooms are one choice of time.
        const options = [...new Set(choices.map(times))];
        return (
          <Words key={type} size={14} mute>
            {classType(language, type)}{" "}
            {options.length > 2
              ? `(${t.choices(options.length)})`
              : listOf(language, options, "or")}
          </Words>
        );
      })}
    </View>
  );
}
