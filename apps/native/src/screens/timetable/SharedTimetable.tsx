/** Someone else's timetable, opened from a link. */

import { termName } from "@site/app/format";
import { decodeShare } from "@uoplan/exchange/share";
import { classSlots, COLORS, loadSnapshots } from "@uoplan/planner";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Screen } from "../../frame/Screen";
import { school, useLoaded } from "../../state/data";
import { planner, restart, usePlan } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useCourseColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Failed } from "../../ui/Failed";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { Week } from "./Week";

const text = defineText({
  en: {
    title: "A shared timetable",
    use: "Use this timetable",
    mine: "Back to mine",
    replaces: "This replaces your courses for the term. You can undo it.",
    gone: "This link does not work",
    goneWhy: "It may be incomplete, from an older version of uoplan, or for a term that is over.",
    start: "Go to your timetable",
  },
  fr: {
    title: "Un horaire partagé",
    use: "Utiliser cet horaire",
    mine: "Revenir au mien",
    replaces: "Vos cours pour cette session seront remplacés. Vous pourrez annuler.",
    gone: "Ce lien ne fonctionne pas",
    goneWhy:
      "Il est peut-être incomplet, d’une ancienne version d’uoplan, ou pour une session terminée.",
    start: "Aller à votre horaire",
  },
});

export function SharedTimetable({ code }: { code: string }) {
  const t = useText(text);
  const language = useLanguage();
  const router = useRouter();
  const mine = usePlan();
  const courseColors = useCourseColors();
  const shared = decodeShare(code);
  const elsewhere = shared && shared.school !== school.id ? shared.school : null;

  useEffect(() => {
    // The link says which school it is for, whatever the app was showing.
    if (elsewhere) restart(elsewhere);
  }, [elsewhere]);

  const { value, failed, retry } = useLoaded(code, async (data) => {
    const term = shared && data.term(shared.term);
    if (!term || elsewhere) return null;
    const snapshots = await loadSnapshots(data, term.id, Object.keys(shared.timetable));
    return { term, snapshots };
  });

  const leave = () => router.dismissTo("/");
  if (failed) {
    return (
      <Screen back>
        <Failed retry={retry} />
      </Screen>
    );
  }
  if (elsewhere || value === undefined) {
    return (
      <Screen back>
        <Skeleton width={260} height={34} />
        <Skeleton height={520} />
      </Screen>
    );
  }
  if (!shared || !value) {
    return (
      <Screen back>
        <Card>
          <Heading level={1}>{t.gone}</Heading>
          <Words mute>{t.goneWhy}</Words>
          <Button look="primary" title={t.start} onPress={leave} />
        </Card>
      </Screen>
    );
  }

  const { timetable } = shared;
  const codes = Object.keys(timetable);
  const hasMine = mine.courses.length > 0;
  return (
    <Screen back>
      <View>
        <Heading level={1}>{shared.title ?? t.title}</Heading>
        <Words mute>{termName(language, value.term)}</Words>
      </View>
      <View style={styles.actions}>
        <Button
          look="primary"
          title={t.use}
          onPress={() => {
            void planner.open(value.term.id, timetable);
            leave();
          }}
        />
        {hasMine && <Button title={t.mine} onPress={leave} />}
      </View>
      {hasMine && (
        <Words size={14} mute>
          {t.replaces}
        </Words>
      )}
      <Card>
        <Week
          slots={classSlots(value.term, timetable, value.snapshots)}
          colors={Object.fromEntries(codes.map((c, i) => [c, i % COLORS]))}
        />
      </Card>
      {codes.map((c, i) => {
        const [background, ink] = courseColors(i);
        return (
          <View key={c} style={[styles.course, { backgroundColor: background }]}>
            <Words color={ink}>
              <Words weight={700} color={ink}>
                {c}
              </Words>{" "}
              {value.snapshots[c]?.title}
            </Words>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  course: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 },
});
