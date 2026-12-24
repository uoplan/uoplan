import { number } from "@site/app/format";
import type { Met, PrerequisiteStatus } from "@uoplan/degree";
import { Fragment } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { openCourse } from "../../state/links";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors, useCourseColors } from "../../state/theme";
import { CourseText } from "../../ui/CourseText";
import { Icon } from "../../ui/Icon";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    all: "and",
    any: "or",
    passed: "passed",
    planned: "planned",
    sameTerm: "or at the same time",
    credits: (count: string) => `${count} credits`,
    soFar: (done: string) => `you have ${done}`,
  },
  fr: {
    all: "et",
    any: "ou",
    passed: "réussi",
    planned: "prévu",
    sameTerm: "ou en même temps",
    credits: (count) => `${count} crédits`,
    soFar: (done) => `vous en avez ${done}`,
  },
});

/** A course as a small button, ticked when it is passed. */
export function CourseChip({ code, met }: { code: string; met?: Met }) {
  const t = useText(text);
  const { bg, ink } = useColors();
  const [green, greenInk] = useCourseColors()(1);
  const isPassed = met === "yes";
  const words = met === "planned" ? `${code}, ${t.planned}` : code;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={isPassed ? `${code}, ${t.passed}` : words}
      onPress={() => openCourse(code)}
      style={[styles.chip, { backgroundColor: isPassed ? green : bg }]}
    >
      {isPassed && <Icon name="check" size={16} color={greenInk} />}
      <Words weight={600} color={isPassed ? greenInk : ink}>
        {words}
      </Words>
    </Pressable>
  );
}

/**
 * A prerequisite rule: parts joined by "and" or "or". Parts that hold parts get
 * a line each, and any deeper ones brackets.
 */
export function Rule({ status, depth = 0 }: { status: PrerequisiteStatus; depth?: number }) {
  const t = useText(text);
  const language = useLanguage();
  const { rule, met, credits } = status;
  if (rule.type === "course") {
    if (!rule.sameTerm) return <CourseChip code={rule.code} met={met} />;
    return (
      <View style={styles.inline}>
        <CourseChip code={rule.code} met={met} />
        <Words size={14} mute>
          ({t.sameTerm})
        </Words>
      </View>
    );
  }
  if (rule.type === "other" || rule.type === "credits") {
    const asked = rule.type === "credits" ? t.credits(number(language, rule.credits, 2)) : "";
    const done = credits?.done ?? 0;
    const soFar = done > 0 && met !== "yes" ? ` (${t.soFar(number(language, done, 2))})` : "";
    return <CourseText style={styles.words}>{(rule.text ?? asked) + soFar}</CourseText>;
  }
  // "A and (B and C)" is "A and B and C".
  const of = status.of.flatMap((part) => (part.rule.type === rule.type ? part.of : part));
  const isStacked = depth === 0 && of.some((part) => part.of.length > 0);
  const hasBrackets = depth > 1;
  return (
    <View style={isStacked ? styles.stacked : styles.inline}>
      {hasBrackets && <Words>(</Words>}
      {of.map((part, i) => (
        // oxlint-disable-next-line react/no-array-index-key -- a rule never changes
        <Fragment key={i}>
          {i > 0 && <Words weight={isStacked ? 600 : 400}>{t[rule.type]}</Words>}
          <Rule status={part} depth={depth + 1} />
        </Fragment>
      ))}
      {hasBrackets && <Words>)</Words>}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  words: { flexShrink: 1 },
  inline: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  stacked: { alignItems: "flex-start", gap: 8 },
});
