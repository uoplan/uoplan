import { termName, titleIn } from "@site/app/format";
import type { Course } from "@uoplan/data";
import { useDeferredValue, useEffect, useState } from "react";
import { View } from "react-native";
import { findCourses, findInDescriptions, isOffered } from "@site/app/courses";
import { useTerm } from "../state/planner";
import { defineText, useLanguage, useText } from "../state/text";
import { useData } from "../state/data";
import { Row } from "./Row";
import { SearchField } from "./SearchField";
import { Words } from "./Words";

const text = defineText({
  en: {
    placeholder: "Add a course by code or name",
    none: (query: string) => `Nothing matches “${query}”`,
    away: (term: string) => `Not offered in ${term}`,
    loading: "Loading courses",
  },
  fr: {
    placeholder: "Ajouter un cours par code ou par nom",
    none: (query) => `Aucun résultat pour « ${query} »`,
    away: (term) => `Pas offert à la session ${term}`,
    loading: "Chargement des cours",
  },
});

interface Props {
  onPick: (course: Course) => void;
  /** Already chosen, so not offered again. */
  except?: readonly string[];
  placeholder?: string;
  autoFocus?: boolean;
  /** Lets courses of any term be picked. */
  anyTerm?: boolean;
}

/** A field that finds courses as you type, with what it finds below. */
export function CourseSearch({ onPick, except = [], placeholder, autoFocus, anyTerm }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const term = useTerm();
  const [query, setQuery] = useState("");
  const typed = useDeferredValue(query.trim());
  const can = (course: Course) => anyTerm === true || isOffered(course, term?.id ?? null);

  const isNew = (course: Course) => !except.includes(course.code);
  const found = data ? findCourses(data, typed, language).filter(isNew).slice(0, 30) : [];
  // Those that can be added come first, in both cases best match first.
  const direct = [...found.filter(can), ...found.filter((c) => !can(c)).slice(0, 5)].slice(0, 12);
  const more = useDescriptionMatches(typed, direct.length).filter(
    (c) => can(c) && !direct.includes(c) && !except.includes(c.code),
  );
  const list = [...direct, ...more].slice(0, 12);

  return (
    <View style={{ gap: 6 }}>
      <SearchField
        placeholder={placeholder ?? t.placeholder}
        autoFocus={autoFocus}
        value={query}
        onChangeText={setQuery}
      />
      {typed !== "" &&
        list.map((course) => (
          <Row
            key={course.code}
            title={course.code}
            sub={titleIn(language, course)}
            action={can(course) ? "plus" : undefined}
            disabled={!can(course)}
            onPress={() => {
              onPick(course);
              setQuery("");
            }}
          >
            {!can(course) && term && (
              <Words size={14} mute>
                {t.away(termName(language, term))}
              </Words>
            )}
          </Row>
        ))}
      {typed !== "" && list.length === 0 && (
        <Words mute style={{ padding: 12 }}>
          {data ? t.none(typed) : t.loading}
        </Words>
      )}
    </View>
  );
}

/** When few titles match, looks through the descriptions too. */
function useDescriptionMatches(typed: string, matches: number): Course[] {
  const data = useData();
  const [found, setFound] = useState<{ query: string; courses: Course[] }>();
  useEffect(() => {
    if (!data || typed.length < 4 || /\d/.test(typed) || matches > 3) return;
    let current = true;
    const look = async () => {
      try {
        const courses = await findInDescriptions(data, typed);
        if (current) setFound({ query: typed, courses });
      } catch {
        // The matches by title are still there.
      }
    };
    const timer = setTimeout(() => void look(), 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [data, typed, matches]);
  return found?.query === typed ? found.courses : [];
}
