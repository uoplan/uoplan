/** Courses passed before, collected on the page itself: type them, or drop in a transcript. */

import type { Degree } from "@uoplan/planner";
import { school } from "../../app/data.ts";
import { defineText, useText } from "../../app/text.ts";
import { CourseSearch } from "../../ui/CourseSearch.tsx";
import { CourseTags } from "./CourseTags.tsx";
import css from "./Passed.module.css";
import { Transcript, withTranscript } from "./Transcript.tsx";
import { editDegree } from "./useDegree.ts";

const text = defineText({
  en: { label: "Courses you passed", add: "Add a course you passed" },
  fr: { label: "Cours réussis", add: "Ajouter un cours réussi" },
});

export function Passed({ passed }: Pick<Degree, "passed">) {
  const t = useText(text);
  const codes = passed.map((course) => course.code);
  // The others are in the card of their term.
  const loose = passed.filter((course) => !course.when);
  return (
    <section className={css.passed} aria-label={t.label}>
      <CourseSearch
        anyTerm
        placeholder={t.add}
        except={codes}
        onPick={({ code }) =>
          editDegree((degree) => ({ ...degree, passed: [...degree.passed, { code }] }))
        }
      />
      {school.has.transcripts && (
        <Transcript onRead={(found) => editDegree((now) => withTranscript(now, found))} />
      )}
      <CourseTags
        codes={loose.map((course) => course.code)}
        slots={4}
        onRemove={(at) =>
          editDegree((degree) => ({
            ...degree,
            passed: degree.passed.filter((course) => course !== loose[at]),
          }))
        }
      />
    </section>
  );
}
