import { nameIn, number } from "@site/app/format";
import { isFiltering, setFilters, useFilters } from "@site/pages/courses/filters";
import { useResults } from "@site/pages/courses/useResults";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useDeferredValue, useState } from "react";
import { ScrollView } from "react-native";
import { Screen } from "../../frame/Screen";
import { school, useData } from "../../state/data";
import { usePlan, usePlanner } from "../../state/planner";
import { defineText, plural, useLanguage, useText } from "../../state/text";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Failed } from "../../ui/Failed";
import { SearchField } from "../../ui/SearchField";
import { ShowMore } from "../../ui/ShowMore";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { Browse } from "./Browse";
import { CourseList } from "./CourseList";
import { FilterPanel } from "./FilterPanel";
import { Professors, useProfessors } from "./Professors";

const text = defineText({
  en: {
    title: "Find a course",
    search: "Search by code, name or professor",
    needed: "I still need",
    fits: "Fits my timetable",
    highGrades: "Lots of A grades",
    more: "More filters",
    course: "course",
    courses: "courses",
    none: "Nothing matches. Try a shorter search or turn off a filter.",
    noCourse: "No course matches.",
    filterOff: (name: string) => `Stop showing only ${name}`,
  },
  fr: {
    title: "Trouver un cours",
    search: "Chercher par code, nom ou professeur",
    needed: "Il me reste à faire",
    fits: "Entre dans mon horaire",
    highGrades: "Beaucoup de A",
    more: "Plus de filtres",
    course: "cours",
    courses: "cours",
    none: "Aucun résultat. Raccourcissez la recherche ou retirez un filtre.",
    noCourse: "Aucun cours ne correspond.",
    filterOff: (name) => `Ne plus afficher seulement ${name}`,
  },
});

export function Courses() {
  const t = useText(text);
  const language = useLanguage();
  const router = useRouter();
  const data = useData();
  // Links to the site can hold a search and a subject.
  const { q = "", subject: linked } = useLocalSearchParams<{ q?: string; subject?: string }>();
  const subject = linked ? linked.toUpperCase() : undefined;
  const [query, setQuery] = useState(q);
  const [lastLinked, setLastLinked] = useState(q);
  if (q !== lastLinked) {
    setLastLinked(q);
    setQuery(q);
  }
  const typed = useDeferredValue(query.trim());
  const filters = useFilters();
  const [isOpen, setOpen] = useState(false);

  const results = useResults(data, typed, subject, filters);
  const professors = useProfessors(typed);
  const { courses } = results;
  const people = professors && professors.length > 0 && (
    <Professors key={typed} list={professors} />
  );
  const chooseSubject = (chosen?: string) => router.setParams({ subject: chosen });

  return (
    <Screen>
      <Heading level={1}>{t.title}</Heading>
      <SearchField placeholder={t.search} value={query} onChangeText={setQuery} />
      <Chips
        subject={subject}
        onSubject={chooseSubject}
        isOpen={isOpen}
        onOpen={() => setOpen(!isOpen)}
      />
      {isOpen && data && (
        <FilterPanel data={data} filters={filters} subject={subject} onSubject={chooseSubject} />
      )}
      {typed === "" && !subject && !isFiltering(filters) ? (
        <Browse data={data} onSubject={chooseSubject} />
      ) : results.failed ? (
        <Failed retry={results.retry} />
      ) : (
        <>
          {!results.isDirect && people}
          {!courses && <Skeleton height={600} />}
          {courses?.length === 0 && (
            <Card>
              <Words mute>{people ? t.noCourse : t.none}</Words>
            </Card>
          )}
          {courses && courses.length > 0 && (
            <>
              <Words size={14} mute accessibilityLiveRegion="polite">
                {number(language, courses.length)}
                {results.hasMore && "+"} {plural(language, courses.length, t.course, t.courses)}
              </Words>
              <ShowMore
                key={JSON.stringify([typed, subject, filters])}
                total={courses.length}
                step={30}
              >
                {(shown) => <CourseList courses={courses.slice(0, shown)} />}
              </ShowMore>
            </>
          )}
          {results.isDirect && people}
        </>
      )}
    </Screen>
  );
}

interface ChipsProps {
  subject: string | undefined;
  onSubject: (subject?: string) => void;
  isOpen: boolean;
  onOpen: () => void;
}

/** The filters most people use, in one line that scrolls sideways. */
function Chips({ subject, onSubject, isOpen, onOpen }: ChipsProps) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const filters = useFilters();
  const hasDegree = usePlanner((s) => (s.degree?.programs.length ?? 0) > 0);
  const hasCourses = usePlan().courses.length > 0;
  const chosen = subject && data?.subjects.get(subject);
  const toggle = (name: "needed" | "fits" | "highGrades") => (
    <Button
      title={t[name]}
      pressed={filters[name] === true}
      onPress={() => setFilters({ [name]: !filters[name] })}
    />
  );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -14 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}
    >
      {chosen && (
        <Button
          pressed
          icon="close"
          title={nameIn(language, chosen)}
          accessibilityLabel={t.filterOff(nameIn(language, chosen))}
          onPress={() => onSubject()}
        />
      )}
      {hasDegree && toggle("needed")}
      {hasCourses && toggle("fits")}
      {school.has.grades && toggle("highGrades")}
      <Button
        icon="tune"
        title={t.more}
        accessibilityState={{ expanded: isOpen }}
        onPress={onOpen}
      />
    </ScrollView>
  );
}
