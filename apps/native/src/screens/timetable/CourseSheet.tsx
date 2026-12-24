/** A chosen course: its sections, and what can be done with it. */

import { letter, titleIn } from "@site/app/format";
import { swapTo } from "@uoplan/planner";
import { StyleSheet, View } from "react-native";
import { openCourse } from "../../state/links";
import { closeSheet, openSheet } from "../../state/overlay";
import { planner, school, usePlan } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useData, useLoaded } from "../../state/data";
import { useColors, useCourseColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Lines } from "../../ui/Lines";
import { Link } from "../../ui/Link";
import { Sheet } from "../../ui/Sheet";
import { Words } from "../../ui/Words";
import { ClassChoice } from "./ClassChoice";
import { SwapSheet } from "./SwapSheet";

const text = defineText({
  en: {
    average: "average",
    swap: "Swap",
    remove: "Remove",
    page: "Course page",
    never: "Remove and never suggest again",
    free: "Let uoplan choose the sections again",
  },
  fr: {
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
  const { panel, mute } = useColors();
  const tint = useCourseColors()(plan.colors[code]);
  const average =
    course && course.average > 0 && school.has.grades && `${letter(course.average)} ${t.average}`;
  const sections = snapshot?.sections ?? [];
  const types = [...new Set(sections.map((s) => s.type))];
  const act = (action: () => void) => () => {
    closeSheet();
    action();
  };
  return (
    <Sheet
      title={code}
      sub={titleIn(language, snapshot ?? course ?? { title: "" })}
      tint={tint}
      facts={
        <View style={styles.facts}>
          {average && (
            <Words size={15} weight={600} style={[styles.average, { backgroundColor: panel }]}>
              {average}
            </Words>
          )}
          <Link size={15} color={tint[1]} style={styles.page} onPress={act(() => openCourse(code))}>
            {t.page}
          </Link>
        </View>
      }
    >
      <Lines>
        {types.map((type) => (
          <ClassChoice
            key={type}
            code={code}
            type={type}
            sections={sections}
            people={snapshot.people}
            mine={chosen[type]}
            swapFor={(id) => swaps && (swapTo(swaps, chosen, type, id) ?? null)}
          />
        ))}
      </Lines>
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
      <Button
        look="quiet"
        color={mute}
        title={t.never}
        onPress={act(() => void planner.never(code))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  facts: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 4 },
  page: { paddingVertical: 11 },
  average: { overflow: "hidden", paddingVertical: 4, paddingHorizontal: 12, borderRadius: 14 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, paddingHorizontal: 8 },
});
