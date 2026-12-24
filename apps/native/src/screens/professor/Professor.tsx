import { letter, nameIn, number, rating } from "@site/app/format";
import { surveyAverage } from "@site/app/marks";
import { findProfessor, professorSlug } from "@site/app/professors";
import { colleagues, loadTaught, subjectsOf } from "@site/pages/professor/taught";
import type { Taught } from "@site/pages/professor/taught";
import type { SchoolData } from "@uoplan/data";
import type { ProfessorRow } from "@uoplan/data/schema";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Screen } from "../../frame/Screen";
import { school, useLoaded } from "../../state/data";
import { openAddress, openProfessor, openSite } from "../../state/links";
import { defineText, plural, useLanguage, useText } from "../../state/text";
import { Button } from "../../ui/Button";
import { Failed, NotFound } from "../../ui/Failed";
import { Link } from "../../ui/Link";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { Evaluations } from "./Evaluations";
import { TaughtCourses } from "./TaughtCourses";
import { Teaching } from "./Teaching";

const text = defineText({
  en: {
    evaluations: "student evaluations",
    ratings: (count: string, one: boolean) => `RateMyProfessors, ${count} rating${one ? "" : "s"}`,
    average: "average grade",
    compare: "Compare with another professor",
    colleagues: "Teaches the same courses",
    none: "We have no courses on record for this professor.",
  },
  fr: {
    evaluations: "évaluations des étudiants",
    ratings: (count, one) => `RateMyProfessors, ${count} évaluation${one ? "" : "s"}`,
    average: "note moyenne",
    compare: "Comparer à une autre personne",
    colleagues: "Donnent les mêmes cours",
    none: "Aucun cours n’est associé à cette personne dans nos données.",
  },
});

export function Professor() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { value, failed, retry } = useLoaded(`professor ${slug}`, async (data) => {
    const { professors } = await data.professors();
    const at = findProfessor(professors, slug);
    if (at === undefined) return null;
    return { data, at, row: professors[at], colleagues: colleagues(professors, at) };
  });
  return (
    <Screen back>
      {failed ? (
        <Failed retry={retry} />
      ) : value === null ? (
        <NotFound />
      ) : value ? (
        <Found {...value} />
      ) : (
        <>
          <Skeleton width={260} height={34} />
          <Cards count={3} />
        </>
      )}
    </Screen>
  );
}

interface FoundProps {
  data: SchoolData;
  row: ProfessorRow;
  /** Their place in the list of professors. */
  at: number;
  colleagues: ProfessorRow[];
}

function Found({ data, row, at, colleagues: others }: FoundProps) {
  const t = useText(text);
  const codes = row[5];
  const {
    value: taught,
    failed,
    retry,
  } = useLoaded(`taught ${at}`, (d) => loadTaught(d, at, codes));
  return (
    <>
      <Heading level={1}>{row[0]}</Heading>
      <Facts data={data} row={row} taught={taught} />
      <Link onPress={() => openSite(`/explore/compare/professors?ids=${professorSlug(row)}`)}>
        {t.compare}
      </Link>
      {codes.length === 0 && <Words mute>{t.none}</Words>}
      {failed && <Failed retry={retry} />}
      {codes.length > 0 && !taught && !failed && <Cards count={Math.min(codes.length, 3)} />}
      {taught && (
        <>
          <Teaching terms={taught.teaching} />
          <TaughtCourses courses={taught.courses} listed={taught.listed} />
          <Evaluations surveys={taught.surveys} />
        </>
      )}
      {others.length > 0 && (
        <>
          <Heading style={{ marginTop: 8 }}>{t.colleagues}</Heading>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {others.map((other) => (
              <Button
                key={professorSlug(other)}
                title={other[0]}
                onPress={() => openProfessor(professorSlug(other))}
              />
            ))}
          </View>
        </>
      )}
    </>
  );
}

const Cards = ({ count }: { count: number }) =>
  Array.from({ length: count }, (_, i) => (
    <Skeleton key={i} height={school.has.grades ? 206 : 84} />
  ));

type FactsProps = Pick<FoundProps, "data" | "row"> & { taught: Taught | undefined };

/** The subjects, then "4.2 / 5 student evaluations" and the like. */
function Facts({ data, row, taught }: FactsProps) {
  const t = useText(text);
  const language = useLanguage();
  const [, rated, ratings, average, , codes, , profiles] = row;
  const evaluated = taught ? surveyAverage(taught.surveys) : 0;
  const outOfFive = (tenths: number) => <Words weight={600}>{rating(language, tenths)} / 5</Words>;
  const reviews = t.ratings(
    number(language, ratings),
    plural(language, ratings, "one", "many") === "one",
  );
  const profile = profiles?.[0];
  const subjects = subjectsOf(codes)
    .slice(0, 2)
    .flatMap((code) => data.subjects.get(code) ?? [])
    .map((subject) => nameIn(language, subject));
  return (
    <View style={{ gap: 4 }}>
      {subjects.length > 0 && <Words mute>{[...new Set(subjects)].join(", ")}</Words>}
      {average > 0 && (
        <Words>
          <Words weight={600}>{letter(average)}</Words> {t.average}
        </Words>
      )}
      {rated > 0 && (
        <Words>
          {outOfFive(rated)}{" "}
          {profile ? (
            <Link
              onPress={() => openAddress(`https://www.ratemyprofessors.com/professor/${profile}`)}
            >
              {reviews}
            </Link>
          ) : (
            reviews
          )}
        </Words>
      )}
      {evaluated > 0 && (
        <Words>
          {outOfFive(Math.round(evaluated / 10))} {t.evaluations}
        </Words>
      )}
    </View>
  );
}
