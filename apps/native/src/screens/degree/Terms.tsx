import { termName } from "@site/app/format";
import { passTerm, planLater, termCards } from "@site/app/studied";
import type { StudiedCourse, TermCard } from "@site/app/studied";
import { keyOf, slotOf } from "@site/app/termKeys";
import { missingText } from "@site/pages/degree/missingText";
import { editDegree } from "@site/pages/degree/useDegree";
import type { SchoolData } from "@uoplan/data";
import type { CourseCode, Term } from "@uoplan/data/schema";
import type { PrerequisiteStatus } from "@uoplan/degree";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { openSheet } from "../../state/overlay";
import { planner, usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors, useCourseColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import type { ButtonProps } from "../../ui/Button";
import { Card } from "../../ui/Card";
import { Icon } from "../../ui/Icon";
import { Heading, Words } from "../../ui/Words";
import { CourseLink } from "./CourseLine";
import { PlanTermSheet } from "./PlanTermSheet";

const text = defineText({
  en: {
    earlier: "Passed earlier",
    current: "In progress",
    open: (term: string) => `Open the ${term} timetable`,
    choose: "Choose courses",
    add: "Add a course",
    passed: "I passed these",
    remove: (code: string) => `Remove ${code}`,
    needs: (what: string) => (what ? `Needs ${what} first` : "Prerequisite missing"),
    away: "Not offered this term",
  },
  fr: {
    earlier: "Réussis auparavant",
    current: "En cours",
    open: (term) => `Ouvrir l’horaire : ${term}`,
    choose: "Choisir des cours",
    add: "Ajouter un cours",
    passed: "J’ai réussi ces cours",
    remove: (code) => `Retirer ${code}`,
    needs: (what) => (what ? `Exige d’abord ${what}` : "Préalable manquant"),
    away: "Pas offert à cette session",
  },
});

interface Props {
  data: SchoolData;
  courses: readonly StudiedCourse[];
  upNext: Term;
  /** Prerequisites that will not be met, by course. */
  missing?: ReadonlyMap<CourseCode, PrerequisiteStatus>;
}

const WIDTH = 236;
const GAP = 10;

/** Every term of the degree side by side, starting at the one coming up. */
export function Terms({ data, courses, upNext, missing }: Props) {
  const [now] = useState(() => new Date());
  const cards = termCards(courses, keyOf(upNext), now);
  const first = cards.findIndex((card) => card.state !== "done");
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentOffset={{ x: Math.max(0, first) * (WIDTH + GAP), y: 0 }}
      style={{ marginHorizontal: -14 }}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: 14 }}
    >
      {cards.map((card) => (
        <OneTerm key={card.key ?? ""} data={data} card={card} missing={missing} />
      ))}
    </ScrollView>
  );
}

function OneTerm({ data, card, missing }: Pick<Props, "data" | "missing"> & { card: TermCard }) {
  const t = useText(text);
  const language = useLanguage();
  const router = useRouter();
  const { key, state, courses } = card;
  // A term with a timetable is filled there.
  const term = usePlanner((s) => s.terms.find((other) => keyOf(other) === key));
  const isOpen = term && state !== "done" && data.term(term.id);

  const open = async (chosen: Term) => {
    router.navigate("/");
    await planner.chooseTerm(chosen.id);
    await addPlanned(data, chosen);
  };
  const problemOf = ({ code, from }: StudiedCourse) => {
    const isAway =
      isOpen &&
      state !== "current" &&
      from === "later" &&
      !data.course(code)?.terms.includes(term.id);
    if (isAway) return t.away;
    const status = missing?.get(code);
    return status && t.needs(missingText(language, status));
  };
  const name = key ? termName(language, slotOf(key)) : t.earlier;
  return (
    <Card style={[{ width: WIDTH, gap: 8 }, state === "done" && { opacity: 0.7 }]}>
      <Pressable
        disabled={!isOpen}
        accessibilityRole={isOpen ? "button" : undefined}
        accessibilityLabel={isOpen ? t.open(name) : undefined}
        onPress={() => isOpen && void open(term)}
        style={styles.head}
      >
        <Heading level={3} size={17} style={{ flex: 1 }}>
          {name}
        </Heading>
        {state === "current" && (
          <Words size={14} mute>
            {t.current}
          </Words>
        )}
        {isOpen && <Icon name="right" size={16} />}
      </Pressable>
      {courses.map((course, i) => {
        const problem = problemOf(course);
        return (
          <View key={`${course.code} ${i}`} style={{ gap: 4 }}>
            <Chip course={course} isNext={state === "next"} />
            {problem && (
              <View style={styles.problem}>
                <Icon name="warning" size={14} />
                <Words size={14} style={{ flex: 1 }}>
                  {problem}
                </Words>
              </View>
            )}
          </View>
        );
      })}
      {isOpen && state === "next" && courses.length === 0 && (
        <Slot icon="plus" title={t.choose} onPress={() => void open(term)} />
      )}
      {!isOpen && state === "later" && key && (
        <Slot icon="plus" title={t.add} onPress={() => openSheet(<PlanTermSheet term={key} />)} />
      )}
      {card.isOver && key && (
        <Slot
          icon="check"
          title={t.passed}
          onPress={() => editDegree((degree) => passTerm(degree, key, courses))}
        />
      )}
    </Card>
  );
}

/** An empty place under the courses of a term, the size of a course. */
function Slot(props: Pick<ButtonProps, "icon" | "title" | "onPress">) {
  const { bg, mute } = useColors();
  return (
    <Button look="quiet" color={mute} style={[styles.slot, { backgroundColor: bg }]} {...props} />
  );
}

function Chip({ course, isNext }: { course: StudiedCourse; isNext: boolean }) {
  const t = useText(text);
  const { bg, ink } = useColors();
  const courseColors = useCourseColors();
  const { code, from, term = "", color } = course;
  const [background, words] =
    isNext && color !== undefined ? courseColors(color) : ([bg, ink] as const);
  const remove = () =>
    editDegree((degree) =>
      planLater(
        degree,
        term,
        (degree.later[term] ?? []).filter((c) => c !== code),
      ),
    );
  return (
    <View style={[styles.chip, { backgroundColor: background }]}>
      {from === "passed" && <Icon name="check" color={words} />}
      <View style={{ flex: 1 }}>
        <CourseLink code={code} color={words} />
      </View>
      {from === "later" && (
        <Button iconOnly look="quiet" icon="close" title={t.remove(code)} onPress={remove} />
      )}
    </View>
  );
}

/** Moves the courses planned for a term into its timetable, now that it has one. */
async function addPlanned(data: SchoolData, term: Term): Promise<void> {
  const codes = planner.store.getState().degree?.later[keyOf(term)] ?? [];
  const isGiven = (code: CourseCode) => data.course(code)?.terms.includes(term.id) ?? false;
  if (!codes.some(isGiven)) return;
  for (const code of codes.filter(isGiven)) await planner.add(code);
  const rest = codes.filter((code) => !isGiven(code));
  editDegree((degree) => planLater(degree, keyOf(term), rest));
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 32 },
  slot: { justifyContent: "flex-start", paddingHorizontal: 12, borderRadius: 12 },
  problem: { flexDirection: "row", alignItems: "center", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingLeft: 12,
    borderRadius: 12,
  },
});
