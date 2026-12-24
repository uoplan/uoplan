import { knowsPast } from "@site/app/degree";
import { recordOf } from "@site/app/record";
import { saysAll } from "@site/pages/course/rules";
import type { Course } from "@uoplan/data";
import { opensDoorTo, prerequisiteStatus } from "@uoplan/degree";
import type { Met } from "@uoplan/degree";
import { StyleSheet, View } from "react-native";
import { useLoaded } from "../../state/data";
import { usePlanner } from "../../state/planner";
import { defineText, useText } from "../../state/text";
import type { Text } from "../../state/text";
import { Card } from "../../ui/Card";
import { CourseText } from "../../ui/CourseText";
import { ShowMore } from "../../ui/ShowMore";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { CourseChip, Rule } from "./Rule";

const text = defineText({
  en: {
    title: "Before you take it",
    none: "No prerequisites are listed.",
    tick: "A tick means you have passed it.",
    opens: "Opens the door to",
    wording: "In the school’s words:",
    precludes: "No credit together with:",
  },
  fr: {
    title: "Avant de le suivre",
    none: "Aucun préalable n’est indiqué.",
    tick: "Un crochet indique un cours que vous avez réussi.",
    opens: "Ouvre la porte à",
    wording: "Selon l’établissement :",
    precludes: "Aucun crédit en plus de :",
  },
});

const metText: Text<Record<Met, string>> = defineText({
  en: {
    yes: "You have what you need.",
    planned: "You will have what you need once you pass your planned courses.",
    no: "You are still missing something.",
    unknown: "Check with the school whether you meet these.",
  },
  fr: {
    yes: "Vous avez tout ce qu’il faut.",
    planned: "Vous aurez tout ce qu’il faut une fois vos cours prévus réussis.",
    no: "Il vous manque encore quelque chose.",
    unknown: "Vérifiez auprès de l’établissement si vous répondez à ces exigences.",
  },
});

/** What a course asks for first, and which courses ask for it. */
export function BeforeCard({
  course,
  wording,
  precludes,
}: {
  course: Course;
  wording?: string;
  precludes?: string;
}) {
  const t = useText(text);
  const met = useText(metText);
  const { value, failed } = useLoaded("requires", async (data) => ({
    data,
    requires: await data.requires(),
  }));
  const degree = usePlanner((s) => s.degree);
  const plans = usePlanner((s) => s.plans);
  const terms = usePlanner((s) => s.terms);
  const term = usePlanner((s) => s.term);
  if (!value && !failed) return <Skeleton height={220} />;

  const rule = value?.requires[course.code];
  const status =
    rule && value && prerequisiteStatus(rule, recordOf(value.data, { degree, plans, terms, term }));
  const opened = value
    ? opensDoorTo(value.requires, course.code).filter((code) => value.data.courses.has(code))
    : [];
  const knowsStudent = degree !== null && knowsPast(degree);
  return (
    <Card>
      <Heading>{t.title}</Heading>
      {status && <Rule status={status} />}
      {status && knowsStudent && (
        <Words size={14} mute>
          {met[status.met]} {degree.passed.length > 0 && t.tick}
        </Words>
      )}
      {wording && !(rule && saysAll(rule, wording)) && (
        <CourseText size={14} mute>
          {status ? `${t.wording} ${wording}` : wording}
        </CourseText>
      )}
      {!status && !wording && <Words mute>{t.none}</Words>}
      {precludes && (
        <CourseText size={14} mute>
          {`${t.precludes} ${precludes}`}
        </CourseText>
      )}
      {opened.length > 0 && (
        <>
          <Heading style={{ marginTop: 6 }}>{t.opens}</Heading>
          <ShowMore total={opened.length} step={8}>
            {(shown) => (
              <View style={styles.chips}>
                {opened.slice(0, shown).map((code) => (
                  <CourseChip key={code} code={code} />
                ))}
              </View>
            )}
          </ShowMore>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
