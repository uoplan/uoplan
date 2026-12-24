import { letter, rating } from "@site/app/format";
import { professorSlug } from "@site/app/professors";
import type { ProfessorRow } from "@uoplan/data/schema";
import { fold } from "@uoplan/data/words";
import { Pressable } from "react-native";
import { useLoaded } from "../../state/data";
import { openProfessor } from "../../state/links";
import { defineText, useLanguage, useText } from "../../state/text";
import { Card } from "../../ui/Card";
import { Lines } from "../../ui/Lines";
import { Marks } from "../../ui/Marks";
import { ShowMore } from "../../ui/ShowMore";
import { Heading, Words } from "../../ui/Words";

const text = defineText({
  en: {
    title: "Professors",
    teaches: (courses: string) => `Teaches ${courses}`,
    average: "Average",
    rating: "Rating",
  },
  fr: {
    title: "Professeurs",
    teaches: (courses) => `Enseigne ${courses}`,
    average: "Moyenne",
    rating: "Évaluation",
  },
});

/** Everyone with a name in which each typed word starts a word, best known first. */
export function findProfessors(professors: readonly ProfessorRow[], typed: string): ProfessorRow[] {
  const terms = fold(typed).match(/[a-z]+/g) ?? [];
  if (terms.length === 0) return [];
  const score = ([, , ratings, , students]: ProfessorRow) => ratings * 20 + students;
  return professors
    .filter((row) => {
      const words = fold([row[0], ...(row[6] ?? [])].join(" ")).split(/[^a-z]+/);
      return terms.every((term) => words.some((word) => word.startsWith(term)));
    })
    .sort((a, b) => score(b) - score(a));
}

/** `undefined` while loading, and the list stays empty when it cannot load. */
export function useProfessors(typed: string): ProfessorRow[] | undefined {
  // "CSI 2110" is not a name.
  const isName = typed.length >= 3 && !/\d/.test(typed);
  const { value, failed } = useLoaded(isName ? "professors" : "", async (data) =>
    isName ? (await data.professors()).professors : [],
  );
  return value ? findProfessors(value, typed) : failed ? [] : undefined;
}

export function Professors({ list }: { list: readonly ProfessorRow[] }) {
  const t = useText(text);
  const language = useLanguage();
  return (
    <>
      <Heading>{t.title}</Heading>
      <ShowMore total={list.length} step={4}>
        {(shown) => (
          <Card>
            <Lines>
              {list.slice(0, shown).map((row) => {
                const [name, stars, , average, , courses] = row;
                const slug = professorSlug(row);
                return (
                  <Pressable
                    key={slug}
                    accessibilityRole="link"
                    onPress={() => openProfessor(slug)}
                  >
                    <Words weight={700} size={17}>
                      {name}
                    </Words>
                    {courses.length > 0 && (
                      <Words mute>{t.teaches(courses.slice(0, 3).join(", "))}</Words>
                    )}
                    <Marks
                      items={[
                        [t.average, average > 0 && letter(average)],
                        [t.rating, stars > 0 && `${rating(language, stars)} / 5`],
                      ]}
                    />
                  </Pressable>
                );
              })}
            </Lines>
          </Card>
        )}
      </ShowMore>
    </>
  );
}
