import type { Section } from "@uoplan/data/schema";
import { classType } from "../../app/classTypes.ts";
import { termName } from "../../app/format.ts";
import { sectionTimes } from "../../app/sections.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import type { Language } from "../../app/text.ts";
import { CourseCard } from "./CourseCard.tsx";
import css from "./Professor.module.css";
import type { TeachingTerm } from "./taught.ts";

const text = defineText({
  en: { title: (term: string) => `Teaching in ${term}` },
  fr: { title: (term) => `Cours donnés, ${term.toLowerCase()}` },
});

/** The courses of each coming term, with their times. */
export function Teaching({ terms }: { terms: readonly TeachingTerm[] }) {
  const t = useText(text);
  const language = useLanguage();
  return terms.map(({ term, courses }) => (
    <section key={term.id} className="stack">
      <h2>{t.title(termName(language, term))}</h2>
      <div className={css.grid}>
        {courses.map(({ course, sections }) => (
          <CourseCard key={course.code} course={course}>
            <span className={css.times}>
              {mainSections(sections).map((section) => (
                <span key={section.id}>{sectionText(language, section)}</span>
              ))}
            </span>
          </CourseCard>
        ))}
      </div>
    </section>
  ));
}

/** Of a course's lectures, labs and so on, only the first kind. */
const mainSections = (sections: readonly Section[]): Section[] =>
  sections.filter(({ type }) => type === sections[0].type).slice(0, 4);

const sectionText = (language: Language, section: Section): string =>
  `${classType(language, section.type)} ${section.id}: ${sectionTimes(language, section)}`;
