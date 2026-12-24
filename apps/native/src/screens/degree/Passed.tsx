/** Courses passed before, collected on the page itself: type them, or take them from a transcript. */

import type { Degree } from "@uoplan/planner";
import { editDegree } from "@site/pages/degree/useDegree";
import { school } from "../../state/data";
import { defineText, useText } from "../../state/text";
import { Card } from "../../ui/Card";
import { CourseSearch } from "../../ui/CourseSearch";
import { CourseTags } from "./CourseTags";
import { TranscriptButton, withTranscript } from "./TranscriptButton";

const text = defineText({
  en: { add: "Add a course you passed" },
  fr: { add: "Ajouter un cours réussi" },
});

export function Passed({ passed }: Pick<Degree, "passed">) {
  const t = useText(text);
  const codes = passed.map((course) => course.code);
  return (
    <Card>
      <CourseSearch
        anyTerm
        placeholder={t.add}
        except={codes}
        onPick={({ code }) =>
          editDegree((degree) => ({ ...degree, passed: [...degree.passed, { code }] }))
        }
      />
      <CourseTags
        codes={codes}
        onRemove={(at) =>
          editDegree((degree) => ({
            ...degree,
            passed: degree.passed.filter((_, i) => i !== at),
          }))
        }
      />
      {school.has.transcripts && (
        <TranscriptButton onRead={(found) => editDegree((now) => withTranscript(now, found))} />
      )}
    </Card>
  );
}
