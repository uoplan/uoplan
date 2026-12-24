import { isOffered } from "@site/app/courses";
import { termName } from "@site/app/format";
import type { Course } from "@uoplan/data";
import { planner, usePlan, useTerm } from "../state/planner";
import { defineText, useLanguage, useText } from "../state/text";
import { useCourseColors } from "../state/theme";
import { Button } from "./Button";
import { Words } from "./Words";

const text = defineText({
  en: {
    add: "Add",
    added: "Added",
    addLong: "Add to timetable",
    addedLong: "In your timetable",
    addName: (code: string) => `Add ${code} to your timetable`,
    removeName: (code: string) => `${code} is in your timetable. Remove it`,
    away: (term: string) => `Not offered in ${term}`,
  },
  fr: {
    add: "Ajouter",
    added: "Ajouté",
    addLong: "Ajouter à l’horaire",
    addedLong: "Dans votre horaire",
    addName: (code) => `Ajouter ${code} à votre horaire`,
    removeName: (code) => `${code} est dans votre horaire. Le retirer`,
    away: (term) => `Pas offert à la session ${term.toLowerCase()}`,
  },
});

/** Adds a course to the timetable, or removes it. `large` is for a course's own page. */
export function AddCourse({ course, large }: { course: Course; large?: boolean }) {
  const t = useText(text);
  const language = useLanguage();
  const { courses, colors } = usePlan();
  const [background, ink] = useCourseColors()(colors[course.code]);
  const term = useTerm();
  const { code } = course;
  if (courses.includes(code)) {
    return (
      <Button
        icon={large ? "check" : undefined}
        title={large ? t.addedLong : t.added}
        accessibilityLabel={t.removeName(code)}
        color={ink}
        style={[
          { backgroundColor: background, borderColor: background },
          large && { alignSelf: "flex-start" },
        ]}
        onPress={() => void planner.remove(code)}
      />
    );
  }
  if (!isOffered(course, term?.id ?? null)) {
    // The page already says so of a course that no term has.
    if (!large || !term || course.terms.length === 0) return null;
    return <Words mute>{t.away(termName(language, term))}</Words>;
  }
  return (
    <Button
      look={large ? "primary" : "plain"}
      style={large && { alignSelf: "flex-start" }}
      title={large ? t.addLong : t.add}
      accessibilityLabel={t.addName(code)}
      onPress={() => void planner.add(code)}
    />
  );
}
