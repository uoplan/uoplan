import type { Faculty, ProgramSummary } from "@uoplan/data/schema";
import { useEffect, useRef } from "react";
import { useLoaded } from "../../app/data.ts";
import { nameIn } from "../../app/format.ts";
import { useSwap } from "../../app/motion.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { colorOf, FacultyIcon } from "../../ui/FacultyIcon.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { ProgramFields } from "../subject/ProgramFields.tsx";
import { programsIn } from "../subject/programsIn.ts";
import css from "./Faculties.module.css";

const text = defineText({
  en: {
    title: "Or find it by faculty",
    count: (n: number) => `${n} ${n === 1 ? "program" : "programs"}`,
    back: "All faculties",
  },
  fr: {
    title: "Ou trouvez-le par faculté",
    count: (n) => `${n} ${n === 1 ? "programme" : "programmes"}`,
    back: "Toutes les facultés",
  },
});

interface Entry {
  faculty: Faculty;
  programs: ProgramSummary[];
}

interface Props {
  /** Of the catalogue to choose from. */
  year: number;
  onPick: (slug: string) => void;
}

/** Every faculty, and the programs of the one that is chosen, for who would rather look around. */
export function Faculties({ year, onPick }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const [chosen, setChosen] = useSwap<string | null>(null);
  const { value, failed } = useLoaded(`programs of faculties ${year}`, async (data) => {
    const { faculties, subjects } = data.index;
    const programs = await data.programs(year);
    return faculties
      .map((faculty, i): Entry => {
        const own = subjects.filter((subject) => subject.faculty === i);
        return { faculty, programs: programsIn(programs, subjects, own) };
      })
      .filter((entry) => entry.programs.length > 0);
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const isFirst = useRef(true);
  // What was clicked is gone, so whoever uses the keyboard goes on from the heading.
  useEffect(() => {
    if (!isFirst.current) heading.current?.focus();
    isFirst.current = false;
  }, [chosen]);
  // The search field says it when nothing loads.
  if (failed || value?.length === 0) return null;
  const entry = value?.find(({ faculty }) => faculty.slug === chosen);
  if (entry) {
    const { faculty, programs } = entry;
    return (
      <section className="stack">
        <Button look="quiet" icon="left" className={css.back} onClick={() => setChosen(null)}>
          {t.back}
        </Button>
        <h2 ref={heading} tabIndex={-1} className={`${css.name} ${colorOf(faculty.slug)}`}>
          {nameIn(language, faculty)}
          <FacultyIcon faculty={faculty.slug} />
        </h2>
        <ProgramFields programs={programs} onPick={onPick} />
      </section>
    );
  }
  return (
    <section className="stack">
      <h2 ref={heading} tabIndex={-1} style={{ outline: "none" }}>
        {t.title}
      </h2>
      {value ? (
        <ul className={css.list}>
          {value.map(({ faculty, programs }) => (
            <li key={faculty.slug}>
              <button type="button" className={css.faculty} onClick={() => setChosen(faculty.slug)}>
                <FacultyIcon faculty={faculty.slug} />
                <span className="grow">
                  <b>{nameIn(language, faculty)}</b>
                  <span>{t.count(new Set(programs.map((p) => p.title)).size)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Skeleton height={252} />
      )}
    </section>
  );
}
