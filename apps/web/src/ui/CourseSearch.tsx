import type { Course } from "@uoplan/data";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { findCourses, findInDescriptions, isOffered } from "../app/courses.ts";
import { useData } from "../app/data.ts";
import { termName } from "../app/format.ts";
import { loadEngine, useTerm } from "../app/planner.ts";
import { defineText, useLanguage, useText } from "../app/text.ts";
import css from "./CourseSearch.module.css";
import { Icon } from "./Icon.tsx";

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
}

/** A field that finds courses as you type. */
export function CourseSearch({ onPick, except = [], placeholder, autoFocus, anyTerm, above }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const term = useTerm();
  const id = useId();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const typed = useDeferredValue(query.trim());

  const direct = useMemo(() => {
    if (!data || !typed) return [];
    const can = (c: Course) => anyTerm || isOffered(c, term?.id ?? null);
    const found = findCourses(data, typed, (c) => !except.includes(c.code), 30);
    // Those that can be added come first, in both cases best match first.
    return [...found.filter(can), ...found.filter((c) => !can(c)).slice(0, 5)].slice(0, 12);
    // oxlint-disable-next-line react/exhaustive-deps -- `except` is a new list each time
  }, [data, typed, term?.id, anyTerm, except.join()]);

  // Few titles match: look through the descriptions too.
  const [deep, setDeep] = useState<{ query: string; courses: Course[] }>();
  useEffect(() => {
    if (!data || typed.length < 4 || /\d/.test(typed) || direct.length > 3) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const courses = await findInDescriptions(data, typed);
        if (current) setDeep({ query: typed, courses });
      } catch {
        // The matches by title are still there.
      }
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [data, typed, direct.length]);

  const more = deep?.query === typed ? deep.courses : [];
  const list = [
    ...direct,
    ...more.filter(
      (c) =>
        !direct.includes(c) &&
        !except.includes(c.code) &&
        (anyTerm || isOffered(c, term?.id ?? null)),
    ),
  ].slice(0, 12);

  const pick = (course: Course | undefined) => {
    if (!course || (!anyTerm && !isOffered(course, term?.id ?? null))) return;
    onPick(course);
    setQuery("");
    setAt(0);
    input.current?.focus();
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") setAt((n) => Math.min(list.length - 1, n + 1));
    else if (event.key === "ArrowUp") setAt((n) => Math.max(0, n - 1));
    else if (event.key === "Enter") pick(list[at]);
    else if (event.key === "Escape" && query) setQuery("");
    else return;
    event.preventDefault();
  };
  const shown = open && typed !== "";
  return (
    <div className={css.search} onBlur={() => setOpen(false)}>
      <Icon name="search" />
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-expanded={shown}
        aria-controls={id}
        aria-activedescendant={shown && list[at] ? `${id}-${at}` : undefined}
        aria-label={placeholder ?? t.placeholder}
        placeholder={placeholder ?? t.placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- only on the empty start page
        autoFocus={autoFocus}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setAt(0);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
          if (!anyTerm) void loadEngine().catch(() => {});
        }}
        onKeyDown={onKeyDown}
      />
      {shown && (
        <div id={id} role="listbox" className={`${css.list} ${above ? css.above : ""}`}>
          {list.map((course, i) => {
            const can = anyTerm || isOffered(course, term?.id ?? null);
            return (
              // The field keeps the focus; the keyboard works through it.
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
              <div
                key={course.code}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === at}
                aria-disabled={!can}
                className={css.option}
                onPointerDown={(event) => event.preventDefault()}
                onPointerEnter={() => setAt(i)}
                onClick={() => pick(course)}
              >
                <span className="grow">
                  <b>{course.code}</b>
                  <span>{course.title}</span>
                  {!can && term && <span>{t.away(termName(language, term))}</span>}
                </span>
                {can && <Icon name="plus" />}
              </div>
            );
          })}
          {list.length === 0 && <p className={css.none}>{data ? t.none(typed) : t.loading}</p>}
        </div>
      )}
    </div>
  );
}
