import { useKept } from "../../app/useKept.ts";
import { Link } from "@tanstack/react-router";
import type { SchoolData } from "@uoplan/data";
import { normalizeCode } from "@uoplan/data";
import { courseSlug } from "@uoplan/data/words";
import { CourseText } from "../../app/CourseText.tsx";
import { useLoaded } from "../../app/data.ts";
import { letter, number, percent, rating, termName, time, titleIn } from "../../app/format.ts";
import { passedShare } from "../../app/grades.ts";
import { addCounts, studentsIn } from "../../app/marks.ts";
import { useTerm } from "../../app/planner.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { sectionRows } from "../course/sectionRows.ts";
import { Comparison } from "./Comparison.tsx";
import type { KindProps } from "./Comparison.tsx";

const text = defineText({
  en: {
    average: "Average grade",
    passed: "Passed",
    rating: "Student rating",
    credits: "Credits",
    sections: (term: string) => `Sections in ${term}`,
    earliest: "Earliest class",
    needs: "Needs first",
    add: "Compare another course",
    first: "Choose a course",
  },
  fr: {
    average: "Note moyenne",
    passed: "Réussite",
    rating: "Avis des étudiants",
    credits: "Crédits",
    sections: (term) => `Sections, ${term.toLowerCase()}`,
    earliest: "Premier cours de la journée",
    needs: "Préalables",
    add: "Comparer un autre cours",
    first: "Choisir un cours",
  },
});

async function loadCourse(data: SchoolData, id: string, term: string | undefined) {
  const course = await data.anyCourse(normalizeCode(id));
  if (!course) return [];
  const [{ detail }, file] = await Promise.all([
    data.detail(course.code),
    term && course.terms.includes(term) ? data.sections(term, course.subject) : undefined,
  ]);
  const sections = file?.courses.find((c) => c.code === course.code)?.sections ?? [];
  const starts = sections.flatMap((s) => s.meetings.map(([, start]) => start));
  return [
    {
      id,
      course,
      name: course.code,
      average: course.average,
      counts: addCounts((detail.grades ?? []).map((row) => row[2])),
      requires: detail.requires,
      sections: sectionRows(sections).length,
      earliest: starts.length > 0 ? Math.min(...starts) : undefined,
    },
  ];
}

const needs = (text?: string) => text && <CourseText>{text}</CourseText>;

export function Courses({ ids, onChange }: KindProps) {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const fresh = useLoaded([ids, term?.id].join(), async (data) =>
    (await Promise.all(ids.map((id) => loadCourse(data, id, term?.id)))).flat(),
  );
  const loaded = { ...fresh, value: useKept(fresh.value) };
  const list = loaded.value ?? [];
  return (
    <Comparison
      ids={ids}
      onChange={onChange}
      loaded={loaded}
      titleOf={({ course }) => (
        <>
          <Link to="/explore/course/$course" params={{ course: courseSlug(course.code) }}>
            {course.code}
          </Link>
          <span>{titleIn(language, course)}</span>
        </>
      )}
      rows={[
        [t.average, list.map((c) => c.average > 0 && letter(c.average))],
        [
          t.passed,
          list.map((c) => studentsIn(c.counts) > 0 && percent(language, passedShare(c.counts))),
        ],
        [
          t.rating,
          list.map(
            (c) =>
              c.course.survey > 0 && `${rating(language, Math.round(c.course.survey / 10))} / 5`,
          ),
        ],
        [t.credits, list.map((c) => number(language, c.course.credits, 2))],
        [
          t.sections(term ? termName(language, term) : ""),
          list.map((c) => c.sections > 0 && number(language, c.sections)),
        ],
        [t.earliest, list.map((c) => c.earliest !== undefined && time(c.earliest))],
        [t.needs, list.map((c) => needs(c.requires))],
      ]}
      picker={
        <CourseSearch
          anyTerm
          placeholder={ids.length > 0 ? t.add : t.first}
          except={list.map((c) => c.course.code)}
          onPick={(course) => onChange([...ids, courseSlug(course.code)])}
        />
      }
    />
  );
}
