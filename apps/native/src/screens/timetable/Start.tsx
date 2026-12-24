import { termName } from "@site/app/format";
import { ScrollView, StyleSheet, View } from "react-native";
import { openSheet } from "../../state/overlay";
import { planner, usePlanner, useTerm } from "../../state/planner";
import { useSuggestions } from "@site/app/suggestions";
import { defineText, useLanguage, useText } from "../../state/text";
import { Button } from "../../ui/Button";
import { Row } from "../../ui/Row";
import { Skeleton } from "../../ui/Skeleton";
import { Heading, Words } from "../../ui/Words";
import { DegreeSheet } from "../degree/DegreeSheet";
import { AddCourse } from "./AddCourse";
import { TermPicker } from "./TermPicker";

const text = defineText({
  en: {
    title: (term: string) => `What are you taking in ${term}?`,
    noTerm: "What are you taking next term?",
    degree: "Not sure yet? Set your degree",
    degreeSub: "We’ll suggest courses you still need",
    other: "Planning another term?",
  },
  fr: {
    title: (term) => `Quels cours suivrez-vous à la session ${term.toLowerCase()} ?`,
    noTerm: "Quels cours suivrez-vous à la prochaine session ?",
    degree: "Pas encore sûr ? Choisissez votre programme",
    degreeSub: "Nous suggérerons les cours qu’il vous reste",
    other: "Une autre session ?",
  },
});

/** The timetable before the first course. */
export function Start() {
  const t = useText(text);
  const language = useLanguage();
  const term = useTerm();
  const degree = usePlanner((s) => s.degree);
  const { list } = useSuggestions();
  return (
    <ScrollView contentContainerStyle={styles.start}>
      <Heading level={1} size={34} line={1.08}>
        {term ? t.title(termName(language, term)) : t.noTerm}
      </Heading>
      <AddCourse />
      <View style={styles.chips}>
        {list
          ? list
              .slice(0, 4)
              .map(({ code }) => (
                <Button
                  key={code}
                  icon="plus"
                  title={code}
                  onPress={() => void planner.add(code)}
                />
              ))
          : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} width={122} height={44} />)}
      </View>
      {!degree && (
        <Row
          raised
          icon="degree"
          title={t.degree}
          sub={t.degreeSub}
          action="right"
          onPress={() => openSheet(<DegreeSheet />)}
        />
      )}
      <View style={styles.other}>
        <Words mute>{t.other}</Words>
        <TermPicker />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  start: {
    flexGrow: 1,
    justifyContent: "center",
    gap: 20,
    width: "100%",
    maxWidth: 648,
    marginHorizontal: "auto",
    padding: 20,
    paddingBottom: 60,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  other: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
});
