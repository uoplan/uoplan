/** A chosen course: its sections, and what can be done with it. */

import { classType } from "@site/app/classTypes";
import { letter, titleIn } from "@site/app/format";
import type { Section } from "@uoplan/data/schema";
import { swapTo } from "@uoplan/planner";
import { StyleSheet, View } from "react-native";
import { openCourse } from "../../state/links";
import { closeSheet, openSheet } from "../../state/overlay";
import { planner, school, usePlan } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useData, useLoaded } from "../../state/data";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Heading, Words } from "../../ui/Words";
import { SectionOption } from "./SectionOption";
import { SwapSheet } from "./SwapSheet";

const text = defineText({
  en: {
    choose: "Choose a section",
    average: "average",
    swap: "Swap",
    remove: "Remove",
    page: "Course page",
    never: "Remove and never suggest again",
    free: "Let uoplan choose the sections again",
  },
  fr: {
    choose: "Choisir une section",
    average: "moyenne",
    swap: "Remplacer",
    remove: "Retirer",
    page: "Page du cours",
    never: "Retirer et ne plus jamais suggérer",
    free: "Laisser uoplan choisir les sections",
  },
});

export function CourseSheet({ code }: { code: string }) {
  const t = useText(text);
  const language = useLanguage();
  const plan = usePlan();
  const course = useData()?.course(code);
  const snapshot = plan.snapshots[code];
  const chosen = plan.timetable[code] ?? {};
  const { value: swaps } = useLoaded(`${code} ${JSON.stringify(plan.timetable)}`, () =>
    planner.swaps(code),
  );
  const sections = snapshot?.sections ?? [];
  const types = [...new Set(sections.map((s) => s.type))];
  const act = (action: () => void) => () => {
    closeSheet();
    action();
  };
  return (
    <Sheet title={code} sub={titleIn(language, snapshot ?? course ?? { title: "" })}>
      {course && course.average > 0 && school.has.grades && (
        <Words>
          <Words weight={600}>{letter(course.average)}</Words> {t.average}
        </Words>
      )}
      {types.map((type) => (
        <View key={type} style={{ gap: 6 }}>
          <Heading level={3}>{types.length > 1 ? classType(language, type) : t.choose}</Heading>
          {chosenFirst(sections, type, chosen[type]).map((section) => (
            <SectionOption
              key={section.id}
              code={code}
              section={section}
              people={snapshot.people}
              mine={chosen[type] === section.id}
              swap={swaps && (swapTo(swaps, chosen, type, section.id) ?? null)}
              onTake={(swap) => void planner.take(code, swap)}
            />
          ))}
        </View>
      ))}
      {plan.pins[code] && (
        <Button look="quiet" title={t.free} onPress={() => void planner.unpin(code)} />
      )}
      <View style={styles.actions}>
        <Button
          icon="swap"
          title={t.swap}
          style={styles.action}
          onPress={() => openSheet(<SwapSheet code={code} />)}
        />
        <Button
          title={t.remove}
          style={styles.action}
          onPress={act(() => void planner.remove(code))}
        />
      </View>
      <Button title={t.page} onPress={act(() => openCourse(code))} />
      <Button look="quiet" title={t.never} onPress={act(() => void planner.never(code))} />
    </Sheet>
  );
}

function chosenFirst(sections: Section[], type: string, chosen: string | undefined): Section[] {
  const list = sections.filter((s) => s.type === type);
  return [...list.filter((s) => s.id === chosen), ...list.filter((s) => s.id !== chosen)];
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, paddingHorizontal: 8 },
});
