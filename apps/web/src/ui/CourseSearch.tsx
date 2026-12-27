import type { Course } from "@uoplan/data";
import { useDeferredValue, useState } from "react";
import type { ReactNode } from "react";
import { isOffered } from "../app/courses.ts";
import { useData } from "../app/data.ts";
import { termName, titleIn } from "../app/format.ts";
import { loadEngine, useTerm } from "../app/planner.ts";
import { defineText, useLanguage, useText } from "../app/text.ts";
import { useCourseSearch } from "../app/useCourseSearch.ts";
import { Combobox } from "./Combobox.tsx";
import { CourseFacts } from "./CourseFacts.tsx";
import type { IconName } from "./Icon.tsx";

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
  /** Opens above the field, where a phone has room. */
  above?: boolean;
  /** The main thing on its page: larger, with grades and ratings in the list. */
  large?: boolean;
  /** Takes the place of the magnifying glass. */
  before?: ReactNode;
  /** What picking a course does. */
  icon?: IconName;
  /** Picking a course goes to another page. */
  leaves?: boolean;
}

/** A field that finds courses as you type. */
export function CourseSearch({
  onPick,
  except = [],
  placeholder,
  autoFocus,
  anyTerm,
  above,
  large,
  before,
  icon,
  leaves,
}: Props) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const term = useTerm();
  const [query, setQuery] = useState("");
  const typed = useDeferredValue(query.trim());
  const { direct, mentioned } = useCourseSearch(data, typed);

  const can = (c: Course) => anyTerm || isOffered(c, term?.id ?? null);
  const isNew = (c: Course) => !except.includes(c.code);
  // The best matches, those that can be added first.
  const best = direct.filter(isNew).slice(0, 30);
  const list = [
    ...[...best.filter(can), ...best.filter((c) => !can(c)).slice(0, 5)].slice(0, 12),
    ...mentioned.filter((c) => isNew(c) && can(c)),
  ].slice(0, 12);
  return (
    <Combobox
      placeholder={placeholder ?? t.placeholder}
      query={query}
      onQuery={setQuery}
      options={list.map((course) => ({
        key: course.code,
        title: course.code,
        sub: titleIn(language, course),
        facts: large && <CourseFacts course={course} />,
        problem: can(course) || !term ? undefined : t.away(termName(language, term)),
      }))}
      empty={data ? t.none(typed) : t.loading}
      onPick={(code) => {
        const course = list.find((c) => c.code === code);
        if (course) onPick(course);
      }}
      onFocus={() => {
        if (!anyTerm) void loadEngine().catch(() => {});
      }}
      autoFocus={autoFocus}
      above={above}
      large={large}
      before={before}
      icon={icon}
      leaves={leaves}
    />
  );
}
