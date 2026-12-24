import { knowsPast } from "@site/app/degree";
import { number } from "@site/app/format";
import { programTitle } from "@site/app/programs";
import { useDegreeProgress } from "@site/pages/degree/useDegree";
import type { CourseStatus } from "@uoplan/degree";
import { defaultTerm } from "@uoplan/planner";
import type { Degree as SavedDegree } from "@uoplan/planner";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Screen } from "../../frame/Screen";
import { openSheet } from "../../state/overlay";
import { usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors, useCourseColors } from "../../state/theme";
import { Bar } from "../../ui/Bar";
import { Card } from "../../ui/Card";
import { Failed } from "../../ui/Failed";
import { Fold } from "../../ui/Fold";
import { Icon } from "../../ui/Icon";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { Taken } from "./Courses";
import { Immersion } from "./Immersion";
import { MoveSheet } from "./MoveSheet";
import { NextCourses } from "./NextCourses";
import { Passed } from "./Passed";
import { Requirements } from "./Requirements";
import { Settings } from "./Settings";
import { Start } from "./Start";
import { Terms } from "./Terms";

const text = defineText({
  en: {
    doneOf: (done: string, total: string) => `${done} of ${total} credits done`,
    done: (done: string) => `${done} credits done`,
    started: (program: string, year: number) => `${program}, started ${year}`,
    change: "Change degree",
    legend: (done: string) => `${done} done`,
    planned: (planned: string) => `${planned} in progress or planned`,
    left: (left: string) => `${left} left`,
    unclear:
      "The catalogue lists several versions of this program together, so we cannot tell how many credits it takes.",
    gone: "Your program is not in the catalogue of that year. Change your degree to choose another.",
    needs: "What you still need",
    all: "You have a course for every requirement.",
    unused: "Not counted",
    unusedSub:
      "These do not fit a requirement. If your faculty accepts one, press it to choose where it counts.",
    official: "This is a guide, not an official audit. Check with your faculty before you decide.",
  },
  fr: {
    doneOf: (done, total) => `${done} crédits réussis sur ${total}`,
    done: (done) => `${done} crédits réussis`,
    started: (program, year) => `${program}, depuis ${year}`,
    change: "Changer de programme",
    legend: (done) => `${done} réussis`,
    planned: (planned) => `${planned} en cours ou prévus`,
    left: (left) => `${left} à faire`,
    unclear:
      "L’annuaire présente plusieurs versions de ce programme ensemble : nous ne pouvons pas dire combien de crédits il faut.",
    gone: "Votre programme n’est pas dans l’annuaire de cette année-là. Changez de programme pour en choisir un autre.",
    needs: "Ce qu’il vous reste",
    all: "Vous avez un cours pour chaque exigence.",
    unused: "Non comptés",
    unusedSub:
      "Ces cours ne correspondent à aucune exigence. Si votre faculté en accepte un, touchez-le pour le compter.",
    official:
      "Ceci est un guide, et non une vérification officielle. Consultez votre faculté avant de décider.",
  },
});

export function Degree() {
  const degree = usePlanner((s) => s.degree);
  // Whoever just chose a program may have more to tell than that.
  const [isNew, setIsNew] = useState(false);
  return (
    <Screen>
      {degree ? <Overview degree={degree} isNew={isNew} /> : <Start onSet={() => setIsNew(true)} />}
    </Screen>
  );
}

function Overview({ degree, isNew }: { degree: SavedDegree; isNew: boolean }) {
  const t = useText(text);
  const [warm, warmInk] = useCourseColors()(2);
  const [editing, setEditing] = useState(false);
  // Stays while the courses are being added.
  const [asks] = useState(() => isNew || !knowsPast(degree));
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
  // Only a transcript says when a course was passed, and it lists them all.
  const hasTranscript = degree.passed.some((course) => course.when);
  const move = (code: string) =>
    openSheet(<MoveSheet code={code} requirements={progress.requirements} />);
  return (
    <>
      <Head degree={degree} value={value} editing={editing} onEdit={setEditing} />
      <Fold open={editing}>
        <Settings degree={degree} onClose={() => setEditing(false)} />
      </Fold>
      {summaries.length < degree.programs.length && (
        <View style={[styles.warning, { backgroundColor: warm }]}>
          <Icon name="warning" color={warmInk} />
          <Words color={warmInk} style={{ flex: 1 }}>
            {t.gone}
          </Words>
        </View>
      )}
      {asks && !editing && !hasTranscript && <Passed passed={degree.passed} />}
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
          <Taken
            courses={progress.unused.map((code) => ({
              code,
              status: taken.find((c) => c.code === code)?.status,
            }))}
            onMove={move}
          />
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

interface HeadProps {
  degree: SavedDegree;
  value: Value;
  /** Whether the settings are open. */
  editing: boolean;
  onEdit: (editing: boolean) => void;
}

function Head({ degree, value, editing, onEdit }: HeadProps) {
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
  const legend = [
    t.legend(show(done)),
    t.planned(show(planned)),
    ...(hasTotal ? [t.left(show(progress.left))] : []),
  ];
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
        accessibilityState={{ expanded: editing }}
        onPress={() => onEdit(!editing)}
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
      <View style={styles.legend}>
        {legend.map((words) => (
          <Words key={words} size={14} mute>
            {words}
          </Words>
        ))}
      </View>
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
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 18 },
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
