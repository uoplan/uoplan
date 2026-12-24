import { knowsPast } from "@site/app/degree";
import { number } from "@site/app/format";
import { programTitle } from "@site/app/programs";
import { useDegreeProgress } from "@site/pages/degree/useDegree";
import type { CourseStatus } from "@uoplan/degree";
import { defaultTerm } from "@uoplan/planner";
import type { Degree as SavedDegree } from "@uoplan/planner";
import { Pressable, StyleSheet, View } from "react-native";
import { Screen } from "../../frame/Screen";
import { openSheet } from "../../state/overlay";
import { usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors, useCourseColors } from "../../state/theme";
import { Bar } from "../../ui/Bar";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Failed } from "../../ui/Failed";
import { Icon } from "../../ui/Icon";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { CourseLine } from "./CourseLine";
import { DegreeSheet } from "./DegreeSheet";
import { Immersion } from "./Immersion";
import { MoveSheet } from "./MoveSheet";
import { NextCourses } from "./NextCourses";
import { Requirements } from "./Requirements";
import { Terms } from "./Terms";

const text = defineText({
  en: {
    start: "See what your degree still needs",
    startSub:
      "Choose your program and the year you started. You will see your requirements, and which courses you can take next.",
    set: "Set your degree",
    doneOf: (done: string, total: string) => `${done} of ${total} credits done`,
    done: (done: string) => `${done} credits done`,
    started: (program: string, year: number) => `${program}, started ${year}`,
    change: "Change degree",
    planned: (planned: string) => `${planned} in progress or planned`,
    left: (left: string) => `${left} left`,
    unclear:
      "The catalogue lists several versions of this program together, so we cannot tell how many credits it takes.",
    gone: "Your program is not in the catalogue of that year. Change your degree to choose another.",
    past: "Which courses have you passed?",
    pastSub: "Add them, and only what is left will show here.",
    addPast: "Add passed courses",
    needs: "What you still need",
    all: "You have a course for every requirement.",
    unused: "Not counted",
    unusedSub: "These do not fit a requirement. If your faculty accepts one, move it.",
    official: "This is a guide, not an official audit. Check with your faculty before you decide.",
  },
  fr: {
    start: "Voyez ce qu’il vous reste à faire",
    startSub:
      "Choisissez votre programme et l’année où vous avez commencé. Vous verrez vos exigences et les cours que vous pouvez suivre ensuite.",
    set: "Choisir votre programme",
    doneOf: (done, total) => `${done} crédits réussis sur ${total}`,
    done: (done) => `${done} crédits réussis`,
    started: (program, year) => `${program}, depuis ${year}`,
    change: "Changer de programme",
    planned: (planned) => `${planned} en cours ou prévus`,
    left: (left) => `${left} à faire`,
    unclear:
      "L’annuaire présente plusieurs versions de ce programme ensemble : nous ne pouvons pas dire combien de crédits il faut.",
    gone: "Votre programme n’est pas dans l’annuaire de cette année-là. Changez de programme pour en choisir un autre.",
    past: "Quels cours avez-vous réussis ?",
    pastSub: "Ajoutez-les, et seul ce qu’il vous reste s’affichera ici.",
    addPast: "Ajouter les cours réussis",
    needs: "Ce qu’il vous reste",
    all: "Vous avez un cours pour chaque exigence.",
    unused: "Non comptés",
    unusedSub:
      "Ces cours ne correspondent à aucune exigence. Si votre faculté en accepte un, déplacez-le.",
    official:
      "Ceci est un guide, et non une vérification officielle. Consultez votre faculté avant de décider.",
  },
});

const change = () => openSheet(<DegreeSheet />);

export function Degree() {
  const degree = usePlanner((s) => s.degree);
  return <Screen>{degree ? <Overview degree={degree} /> : <Invitation />}</Screen>;
}

function Invitation() {
  const t = useText(text);
  return (
    <View style={styles.start}>
      <Heading level={1} size={32}>
        {t.start}
      </Heading>
      <Words mute>{t.startSub}</Words>
      <Button look="primary" icon="degree" title={t.set} onPress={change} />
    </View>
  );
}

function Overview({ degree }: { degree: SavedDegree }) {
  const t = useText(text);
  const [warm, warmInk] = useCourseColors()(2);
  const terms = usePlanner((s) => s.terms);
  const upNext = terms.find((term) => term.id === defaultTerm(terms));
  const { value, missing, failed, retry } = useDegreeProgress(degree, upNext);
  if (failed) return <Failed retry={retry} />;
  if (!value || !upNext) return <Loading />;

  const { data, summaries, progress, hasTotal, courses, taken } = value;
  // With several programs, each has its own card.
  const cards =
    summaries.length > 1
      ? progress.requirements.map((r) => ({ ...r, title: programTitle(r.title) }))
      : [{ id: "", title: t.needs, children: progress.requirements }];
  const move = (code: string) =>
    openSheet(<MoveSheet code={code} requirements={progress.requirements} />);
  return (
    <>
      <Head degree={degree} value={value} />
      {summaries.length < degree.programs.length && (
        <View style={[styles.warning, { backgroundColor: warm }]}>
          <Icon name="warning" color={warmInk} />
          <Words color={warmInk} style={{ flex: 1 }}>
            {t.gone}
          </Words>
        </View>
      )}
      {!knowsPast(degree) && (
        <Card>
          <Heading>{t.past}</Heading>
          <Words mute>{t.pastSub}</Words>
          <Button look="primary" title={t.addPast} onPress={change} />
        </Card>
      )}
      {summaries.length > 0 &&
        cards.map(({ id, title, children }) => (
          <Card key={id}>
            <Heading>{title}</Heading>
            {progress.complete && <Words>{t.all}</Words>}
            <Requirements requirements={children} plain={!hasTotal} onMove={move} />
          </Card>
        ))}
      {progress.unused.length > 0 && (
        <Card>
          <Heading>{t.unused}</Heading>
          <Words mute>{t.unusedSub}</Words>
          <View>
            {progress.unused.map((code) => (
              <CourseLine
                key={code}
                codes={[code]}
                status={taken.find((c) => c.code === code)?.status}
                onMove={move}
              />
            ))}
          </View>
        </Card>
      )}
      <NextCourses />
      {degree.immersion && (
        <Immersion
          taken={taken}
          isNursing={summaries.some((s) => /\bnursing|infirmi/i.test(s.title))}
        />
      )}
      <Terms data={data} courses={courses} upNext={upNext} missing={missing} />
      <Words size={14} mute>
        {t.official}
      </Words>
    </>
  );
}

type Value = NonNullable<ReturnType<typeof useDegreeProgress>["value"]>;

function Head({ degree, value }: { degree: SavedDegree; value: Value }) {
  const t = useText(text);
  const language = useLanguage();
  const { accent } = useColors();
  const { progress, summaries, hasTotal, taken } = value;
  const creditsOf = (status: CourseStatus) =>
    taken.reduce((sum, course) => sum + (course.status === status ? course.credits : 0), 0);
  // Without a total, what counts is not certain either.
  const done = hasTotal ? progress.done : creditsOf("done");
  const planned = hasTotal ? progress.planned : creditsOf("planned");
  const show = (credits: number) => number(language, credits, 2);
  const names = summaries.map((s) => programTitle(s.title)).join(" + ");
  const program = names ? t.started(names, degree.year) : String(degree.year);
  return (
    <View style={{ gap: 8 }}>
      <Heading level={1}>
        {hasTotal ? t.doneOf(show(done), show(progress.total)) : t.done(show(done))}
      </Heading>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${program}. ${t.change}`}
        onPress={change}
        style={styles.program}
      >
        <Words mute style={{ flexShrink: 1 }}>
          {program}
        </Words>
        <Icon name="edit" size={16} color={accent} />
      </Pressable>
      {hasTotal && (
        <Bar height={12} share={done / progress.total} later={planned / progress.total} />
      )}
      <Words size={14} mute>
        {t.planned(show(planned))}
        {hasTotal && `, ${t.left(show(progress.left))}`}
      </Words>
      {!hasTotal && <Words mute>{t.unclear}</Words>}
    </View>
  );
}

const Loading = () => (
  <>
    <Skeleton width={300} height={34} />
    <Skeleton width={240} height={22} />
    <Skeleton height={12} />
    <Skeleton height={420} />
  </>
);

const styles = StyleSheet.create({
  start: { gap: 16, paddingTop: 48, paddingHorizontal: 6 },
  program: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  warning: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
});
