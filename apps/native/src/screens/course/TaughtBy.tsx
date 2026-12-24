import { letter, number, rating, termName } from "@site/app/format";
import { addCounts, averageOf, studentsIn } from "@site/app/marks";
import { pastTerm } from "@site/app/pastTerm";
import { personSlug } from "@site/app/professors";
import type { GradeRow, People } from "@uoplan/data/schema";
import { Pressable } from "react-native";
import { openProfessor } from "../../state/links";
import { defineText, plural, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Card } from "../../ui/Card";
import { Lines } from "../../ui/Lines";
import { Marks } from "../../ui/Marks";
import { ShowMore } from "../../ui/ShowMore";
import { Heading, Words } from "../../ui/Words";

const text = defineText({
  en: {
    title: "Who has taught it",
    last: (term: string) => `Last in ${term}`,
    student: "student",
    students: "students",
    average: "Average",
    rating: "Rating",
  },
  fr: {
    title: "Qui l’a donné",
    last: (term) => `Dernière fois : ${term.toLowerCase()}`,
    student: "étudiant",
    students: "étudiants",
    average: "Moyenne",
    rating: "Évaluation",
  },
});

/** Professors of past terms with the grades their students got, latest first. */
export function TaughtBy({ rows = [], people }: { rows?: readonly GradeRow[]; people: People }) {
  const t = useText(text);
  const language = useLanguage();
  const { accent } = useColors();
  const list = [...new Set(rows.flatMap((row) => row[1]))]
    .filter((ref) => people[ref])
    .map((ref) => {
      const theirs = rows.filter((row) => row[1].includes(ref));
      const counts = addCounts(theirs.map((row) => row[2]));
      const last = theirs.reduce((latest, [term]) => (term > latest ? term : latest), "");
      return { ref, last, counts, students: studentsIn(counts) };
    })
    .sort((a, b) => b.last.localeCompare(a.last) || b.students - a.students);
  if (list.length === 0) return null;
  return (
    <Card>
      <Heading>{t.title}</Heading>
      <ShowMore total={list.length} step={6}>
        {(shown) => (
          <Lines>
            {list.slice(0, shown).map(({ ref, last, counts, students }) => {
              const [name, stars] = people[ref];
              return (
                <Pressable
                  key={ref}
                  accessibilityRole="link"
                  onPress={() => openProfessor(personSlug(people[ref]))}
                >
                  <Words weight={600} color={accent}>
                    {name}
                  </Words>
                  <Words size={14} mute>
                    {t.last(termName(language, pastTerm(last)))}
                    {students > 0 &&
                      `, ${number(language, students)} ${plural(language, students, t.student, t.students)}`}
                  </Words>
                  <Marks
                    items={[
                      [t.average, students > 0 && letter(averageOf(counts))],
                      [t.rating, stars ? `${rating(language, stars)} / 5` : false],
                    ]}
                  />
                </Pressable>
              );
            })}
          </Lines>
        )}
      </ShowMore>
    </Card>
  );
}
