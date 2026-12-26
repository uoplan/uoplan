import { allMeetings, classSlots, termWeeks } from "@uoplan/planner";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { openSheet } from "../../state/overlay";
import { planner, usePlan, usePlanner, useTerm } from "../../state/planner";
import { defineText, useText } from "../../state/text";
import { useCourseColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Words } from "../../ui/Words";
import { CourseSheet } from "./CourseSheet";
import { NoFit } from "./NoFit";
import { spotsFor } from "./spots";
import { TermPicker } from "./TermPicker";
import { Week } from "./Week";
import { Weeks } from "./Weeks";

const text = defineText({
  en: {
    previous: "Previous timetable",
    next: "Next timetable",
    position: (at: number, of: number) => `${at} of ${of}`,
    none: "No fit",
    noTime: "No set class time:",
  },
  fr: {
    previous: "Horaire précédent",
    next: "Horaire suivant",
    position: (at, of) => `${at} sur ${of}`,
    none: "Aucun",
    noTime: "Sans horaire fixe :",
  },
});

const openCourse = (code: string) => openSheet(<CourseSheet code={code} />);

/** The term, its weeks, and the week with its classes. */
export function Board() {
  const t = useText(text);
  const plan = usePlan();
  const term = useTerm();
  const problem = usePlanner((s) => s.problem);
  const courseColors = useCourseColors();
  const [chosen, setChosen] = useState<{ term: string; week: number } | null>(null);
  const { timetable, snapshots, courses, colors, blocked } = plan;
  const week = chosen && chosen.term === term?.id ? chosen.week : null;

  const slots = useMemo(() => {
    if (!term) return [];
    const weeks = week === null ? [] : termWeeks(term, allMeetings(timetable, snapshots));
    const facts = weeks.find((w) => w.week === week);
    return classSlots(term, timetable, snapshots, facts);
  }, [term, timetable, snapshots, week]);

  if (!term) return null;
  const untimed = courses.filter((c) => timetable[c] && !slots.some((s) => s.course === c));
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.head}>
        <TermPicker look="title" />
        <Stepper />
      </View>
      <Weeks
        term={term}
        plan={plan}
        week={week}
        onChoose={(next) => setChosen(next === null ? null : { term: term.id, week: next })}
      />
      <View>
        <Week
          slots={slots}
          colors={colors}
          blocked={blocked}
          faded={problem !== null}
          actions={{
            open: openCourse,
            spots: async (slot) => spotsFor(await planner.places(slot.course, slot.type)),
            take: ({ course, type }, { swap }) => void planner.take(course, swap, type),
            block: (blocks) => void planner.block(blocks),
          }}
        />
        {problem && <NoFit problem={problem} />}
      </View>
      {untimed.length > 0 && (
        <View style={styles.untimed}>
          <Words size={15} mute>
            {t.noTime}
          </Words>
          {untimed.map((code) => {
            const [background, ink] = courseColors(colors[code]);
            return (
              <Pressable
                key={code}
                accessibilityRole="button"
                hitSlop={4}
                onPress={() => openCourse(code)}
                style={[styles.chip, { backgroundColor: background }]}
              >
                <Words size={15} weight={700} color={ink}>
                  {code}
                </Words>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** Steps through the timetables found. */
function Stepper() {
  const t = useText(text);
  const results = usePlanner((s) => s.results);
  const problem = usePlanner((s) => s.problem);
  const at = results?.at ?? 0;
  const count = results?.timetables.length ?? 0;
  return (
    <View style={styles.stepper}>
      <Button
        iconOnly
        icon="left"
        title={t.previous}
        disabled={at === 0}
        onPress={() => planner.show(at - 1)}
      />
      <Words
        weight={600}
        center
        accessibilityLiveRegion="polite"
        style={{ minWidth: 64, fontVariant: ["tabular-nums"] }}
      >
        {problem ? t.none : results ? t.position(at + 1, count) : "…"}
      </Words>
      <Button
        iconOnly
        icon="right"
        title={t.next}
        disabled={at >= count - 1}
        onPress={() => planner.show(at + 1)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 4 },
  untimed: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    paddingTop: 8,
  },
  chip: {
    justifyContent: "center",
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
});
