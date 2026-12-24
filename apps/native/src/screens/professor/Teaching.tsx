import { classType } from "@site/app/classTypes";
import { termName } from "@site/app/format";
import { sectionTimes } from "@site/app/sections";
import type { TeachingTerm } from "@site/pages/professor/taught";
import type { Section } from "@uoplan/data/schema";
import { Fragment } from "react";
import { View } from "react-native";
import { defineText, useLanguage, useText } from "../../state/text";
import { Heading, Words } from "../../ui/Words";
import { CourseCard } from "./CourseCard";

const text = defineText({
  en: { title: (term: string) => `Teaching in ${term}` },
  fr: { title: (term) => `Cours donnés, ${term.toLowerCase()}` },
});

/** The courses of each coming term, with their times. */
export function Teaching({ terms }: { terms: readonly TeachingTerm[] }) {
  const t = useText(text);
  const language = useLanguage();
  return terms.map(({ term, courses }) => (
    <Fragment key={term.id}>
      <Heading style={{ marginTop: 8 }}>{t.title(termName(language, term))}</Heading>
      {courses.map(({ course, sections }) => (
        <CourseCard key={course.code} course={course}>
          <View>
            {mainSections(sections).map((section) => (
              <Words key={section.id} size={15}>
                {classType(language, section.type)} {section.id}: {sectionTimes(language, section)}
              </Words>
            ))}
          </View>
        </CourseCard>
      ))}
    </Fragment>
  ));
}

/** Of a course's lectures, labs and so on, only the first kind. */
const mainSections = (sections: readonly Section[]): Section[] =>
  sections.filter(({ type }) => type === sections[0].type).slice(0, 4);
