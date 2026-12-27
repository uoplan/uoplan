import { useKept } from "../../app/useKept.ts";
import { Link } from "@tanstack/react-router";
import type { Course, SchoolData } from "@uoplan/data";
import type { People, Section, Term, TermId } from "@uoplan/data/schema";
import { termOf } from "@uoplan/data/term";
import { patternOf } from "@uoplan/planner";
import { useState } from "react";
import { classType } from "../../app/classTypes.ts";
import { useData, useLoaded } from "../../app/data.ts";
import { Failed } from "../../app/Failed.tsx";
import { rating, termName } from "../../app/format.ts";
import { listOf, patternText } from "../../app/patterns.ts";
import { planner, usePlanner } from "../../app/planner.ts";
import { personSlug } from "../../app/professors.ts";
import { sectionTimes } from "../../app/sections.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Select } from "../../ui/Select.tsx";
import { ShowMore } from "../../ui/ShowMore.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import css from "./CoursePage.module.css";
import rows from "./Rows.module.css";
import { sectionRows } from "./sectionRows.ts";
import type { SectionRow } from "./sectionRows.ts";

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
    full: "Full",
    waitlist: "Waitlist",
    closed: "Closed",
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
    full: "Complète",
    waitlist: "Liste d’attente",
    closed: "Fermée",
  },
});

const usualTerm = ({ terms }: Course, planned: TermId | null | undefined): TermId =>
  planned && terms.includes(planned) ? planned : terms[0];

/** Loads what the card shows at first. */
export const usualSections = (data: SchoolData, course: Course) =>
  data.sections(usualTerm(course, planner.store.getState().term), course.subject);

/** The sections of a term the course is given in, first the term being planned. */
export function SectionsCard({ course }: { course: Course }) {
  const t = useText(text);
  const language = useLanguage();
  const data = useData();
  const planned = usePlanner((s) => s.term);
  const [chosen, setChosen] = useState<string>();
  const id = chosen ?? usualTerm(course, planned);
  const terms = course.terms.flatMap((option) => data?.term(option) ?? []);
  const { value, failed, retry } = useLoaded(`${course.code} ${id}`, async (d) => ({
    ...(await d.sections(id, course.subject)),
    of: course.code,
    term: d.term(id),
  }));
  // The other term stays until this one is there.
  const kept = useKept(value);
  const last = kept?.of === course.code ? kept : undefined;
  if (failed) return <Failed small retry={retry} />;
  const list = sectionRows(last?.courses.find((c) => c.code === course.code)?.sections ?? []);
  return (
    <section className={`card stack ${css.sections}`}>
      <div className={css.cardHead}>
        <h2>{terms.length === 1 ? t.titleOf(termName(language, terms[0])) : t.title}</h2>
        {terms.length > 1 && (
          <Select
            look="inline"
            label={t.term}
            value={id}
            options={terms.map((option) => [option.id, termName(language, option)])}
            onChoose={setChosen}
          />
        )}
      </div>
      {last?.term ? (
        <ShowMore key={last.term.id} total={list.length} step={6}>
          {(shown) => (
            <ul className={rows.rows}>
              {list.slice(0, shown).map((row) => (
                <Row
                  key={row.main.id}
                  row={row}
                  people={last.people}
                  term={termOf(last.term!, course.code)}
                />
              ))}
            </ul>
          )}
        </ShowMore>
      ) : (
        <Skeleton height={180} />
      )}
    </section>
  );
}

function Row({
  row: { main, others },
  people,
  term,
}: {
  row: SectionRow;
  people: People;
  term: Term;
}) {
  const t = useText(text);
  const language = useLanguage();
  const professors = (main.professors ?? main.likely ?? []).filter((ref) => people[ref]);
  const times = (section: Section) => {
    const often =
      section.meetings[0] && patternText(language, patternOf(term, section.meetings[0]));
    return [sectionTimes(language, section), often].filter(Boolean).join(", ");
  };
  return (
    <li>
      <div className={rows.who}>
        {professors.length === 0 && t.nobody}
        {!main.professors && professors.length > 0 && `${t.likely} `}
        {professors.map((ref, i) => (
          <span key={ref}>
            {i > 0 && ", "}
            <Link to="/explore/professor/$slug" params={{ slug: personSlug(people[ref]) }}>
              {people[ref][0]}
            </Link>
          </span>
        ))}
        <p>
          {[t.section(main.id), main.rating && t.rated(rating(language, main.rating))]
            .filter(Boolean)
            .join(", ")}{" "}
          {main.status && <span className={rows.status}>{t[main.status]}</span>}
        </p>
        {main.topic && <p>{main.topic}</p>}
        {main.note && (
          <p lang="en" className="clamp" title={main.note}>
            {main.note}
          </p>
        )}
      </div>
      <div className={rows.when}>
        <p>{times(main)}</p>
        {others.map(({ type, choices }) => {
          // Labs at the same time in different rooms are one choice of time.
          const options = [...new Set(choices.map(times))];
          return (
            <p key={type}>
              {classType(language, type)}{" "}
              {options.length > 2
                ? `(${t.choices(options.length)})`
                : listOf(language, options, "or")}
            </p>
          );
        })}
      </div>
    </li>
  );
}
