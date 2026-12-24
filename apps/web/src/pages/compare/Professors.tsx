import { useKept } from "../../app/useKept.ts";
import { Link } from "@tanstack/react-router";
import type { SchoolData } from "@uoplan/data";
import type { ProfessorRow } from "@uoplan/data/schema";
import { courseSlug } from "@uoplan/data/words";
import { useState } from "react";
import { school, useLoaded } from "../../app/data.ts";
import { letter, number, rating } from "../../app/format.ts";
import { addCounts, averageOf, studentsIn, surveyAverage } from "../../app/marks.ts";
import { findProfessor, professorSlug, searchProfessors } from "../../app/professors.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Combobox } from "../../ui/Combobox.tsx";
import { loadTaught } from "../professor/taught.ts";
import { Comparison } from "./Comparison.tsx";
import type { KindProps } from "./Comparison.tsx";

const text = defineText({
  en: {
    average: "Average grade",
    surveys: "Student surveys",
    ratings: "RateMyProfessors",
    students: "Students graded",
    courses: "Courses",
    more: (count: number) => `and ${count} more`,
    add: "Compare another professor",
    first: "Choose a professor",
    none: "Nobody by that name",
    loading: "Loading professors",
  },
  fr: {
    average: "Note moyenne",
    surveys: "Sondages étudiants",
    ratings: "RateMyProfessors",
    students: "Étudiants notés",
    courses: "Cours",
    more: (count) => `et ${count} autres`,
    add: "Comparer une autre personne",
    first: "Choisir une personne",
    none: "Personne de ce nom",
    loading: "Chargement des professeurs",
  },
});

const SHOWN = 6;

async function loadProfessor(data: SchoolData, professors: ProfessorRow[], id: string) {
  const at = findProfessor(professors, id);
  if (at === undefined) return [];
  const row = professors[at];
  const taught = await loadTaught(data, at, row[5]);
  const counts = addCounts(taught.courses.map((c) => c.counts));
  const average = averageOf(counts) || row[3];
  return [{ id, name: row[0], row, counts, average, survey: surveyAverage(taught.surveys) }];
}

export function Professors({ ids, onChange }: KindProps) {
  const t = useText(text);
  const language = useLanguage();
  const [query, setQuery] = useState("");
  const { value: all } = useLoaded("professors", async (d) => (await d.professors()).professors);
  const fresh = useLoaded(ids.join(), async (data) => {
    const { professors } = await data.professors();
    return (await Promise.all(ids.map((id) => loadProfessor(data, professors, id)))).flat();
  });
  const loaded = { ...fresh, value: useKept(fresh.value) };
  const list = loaded.value ?? [];
  const outOfFive = (tenths: number) => tenths > 0 && `${rating(language, tenths)} / 5`;
  const found = searchProfessors(all ?? [], query).filter(
    (row) => !list.some((p) => p.row === row),
  );
  return (
    <Comparison
      ids={ids}
      onChange={onChange}
      loaded={loaded}
      titleOf={({ row }) => (
        <Link to="/explore/professor/$slug" params={{ slug: professorSlug(row) }}>
          {row[0]}
        </Link>
      )}
      rows={[
        [t.average, list.map((p) => p.average > 0 && letter(p.average))],
        [t.surveys, list.map((p) => outOfFive(Math.round(p.survey / 10)))],
        [t.ratings, list.map((p) => outOfFive(p.row[1]))],
        [
          t.students,
          list.map(
            (p) =>
              school.has.grades &&
              studentsIn(p.counts) > 0 &&
              number(language, studentsIn(p.counts)),
          ),
        ],
        [
          t.courses,
          list.map(
            ({ row: [, , , , , codes] }) =>
              codes.length > 0 && (
                <>
                  {codes.slice(0, SHOWN).map((code, i) => (
                    <span key={code}>
                      {i > 0 && ", "}
                      <Link to="/explore/course/$course" params={{ course: courseSlug(code) }}>
                        {code}
                      </Link>
                    </span>
                  ))}{" "}
                  {codes.length > SHOWN && t.more(codes.length - SHOWN)}
                </>
              ),
          ),
        ],
      ]}
      picker={
        <Combobox
          placeholder={ids.length > 0 ? t.add : t.first}
          query={query}
          onQuery={setQuery}
          options={found.slice(0, 12).map((row) => ({
            key: professorSlug(row),
            title: row[0],
            sub: row[5].slice(0, 3).join(", "),
          }))}
          empty={all ? t.none : t.loading}
          onPick={(slug) => onChange([...ids, slug])}
        />
      }
    />
  );
}
