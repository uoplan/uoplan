import { number } from "@site/app/format";
import { arrange, singleCourses, tidyTitle } from "@site/pages/degree/requirementText";
import type { Requirement } from "@uoplan/degree";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { defineText, plural, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Icon } from "../../ui/Icon";
import { Heading, Words } from "../../ui/Words";
import { AmountRing } from "./AmountRing";
import { CourseLine } from "./CourseLine";
import { CourseNeeds } from "./CourseNeeds";

const text = defineText({
  en: {
    of: (done: string, total: string) => `${done} of ${total}`,
    ofCredits: (done: string, total: string) => `${done} of ${total} credits`,
    credit: "credit",
    credits: "credits",
    required: "Required courses",
    list: "Courses from a list",
    electives: "Electives",
    oneOf: "One of these options",
    part: "More requirements",
    checks: "Check these yourself",
    yours: "Fits your courses best",
  },
  fr: {
    of: (done, total) => `${done} sur ${total}`,
    ofCredits: (done, total) => `${done} crédits sur ${total}`,
    credit: "crédit",
    credits: "crédits",
    required: "Cours obligatoires",
    list: "Cours à choisir dans une liste",
    electives: "Cours au choix",
    oneOf: "Une de ces options",
    part: "Autres exigences",
    checks: "À vérifier vous-même",
    yours: "Correspond le mieux à vos cours",
  },
});

/** What a requirement is called: the catalogue's words, or what sort it is. */
export function useRequirementName(): (requirement: Requirement) => string {
  const t = useText(text);
  return ({ title, kind, needs }) => {
    const tidy = tidyTitle(title);
    if (tidy) return tidy;
    if (kind === "one") return t.oneOf;
    if (kind === "all") return t.part;
    const isList = needs.some(
      ({ courses, filters }) => courses.length > 0 && courses.length + filters.length > 1,
    );
    if (isList) return t.list;
    return needs.some((need) => need.filters.length > 0) ? t.electives : t.required;
  };
}

interface Shared {
  /** Only what is asked, where the amounts would not be right. */
  plain: boolean;
  onMove: (code: string) => void;
}

/** One row per requirement, which opens to show the courses. */
export function Requirements({
  requirements,
  ...shared
}: Shared & { requirements: readonly Requirement[] }) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const { required, others, checks } = arrange(requirements);
  return (
    <View style={{ gap: 4 }}>
      {required.length > 0 && (
        <Row name={t.required} plain={shared.plain} amounts={required}>
          <Singles requirements={required} onMove={shared.onMove} />
        </Row>
      )}
      {others.map((requirement) => (
        <Row
          key={requirement.id}
          name={nameOf(requirement)}
          plain={shared.plain}
          amounts={[requirement]}
        >
          <Body requirement={requirement} {...shared} />
        </Row>
      ))}
      {checks.length > 0 && <Checks checks={checks} />}
    </View>
  );
}

const sum = (amounts: readonly Requirement[], part: "credits" | "done" | "planned") =>
  amounts.reduce((all, amount) => all + amount[part], 0);

interface RowProps {
  name: string;
  plain: boolean;
  amounts: readonly Requirement[];
  children: ReactNode;
}

function Row({ name, plain, amounts, children }: RowProps) {
  const { mute } = useColors();
  const [isOpen, setOpen] = useState(false);
  const isComplete = !plain && amounts.every((amount) => amount.complete);
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setOpen(!isOpen)}
        style={styles.row}
      >
        {!plain && (
          <AmountRing
            done={sum(amounts, "done")}
            planned={sum(amounts, "planned")}
            total={sum(amounts, "credits")}
            isComplete={isComplete}
          />
        )}
        <View style={{ flex: 1 }}>
          <Words weight={600} mute={isComplete}>
            {name}
          </Words>
          <Amount amounts={amounts} plain={plain} long />
        </View>
        <View style={isOpen && { transform: [{ rotate: "180deg" }] }}>
          <Icon name="down" size={16} color={mute} />
        </View>
      </Pressable>
      {isOpen && children}
    </View>
  );
}

interface AmountProps extends Pick<RowProps, "amounts" | "plain"> {
  /** Says that these are credits. */
  long?: boolean;
}

function Amount({ amounts, plain, long }: AmountProps) {
  const t = useText(text);
  const language = useLanguage();
  const show = (credits: number) => number(language, credits, 2);
  const total = sum(amounts, "credits");
  if (total === 0) return null;
  const covered = sum(amounts, "done") + sum(amounts, "planned");
  return (
    <Words mute size={long ? 14 : undefined}>
      {plain
        ? `${show(total)} ${plural(language, total, t.credit, t.credits)}`
        : (long ? t.ofCredits : t.of)(show(covered), show(total))}
    </Words>
  );
}

interface SinglesProps extends Pick<Shared, "onMove"> {
  requirements: readonly Requirement[];
}

const Singles = ({ requirements, onMove }: SinglesProps) => (
  <View>
    {requirements.map((requirement) => {
      const [taken] = requirement.courses;
      return (
        <CourseLine
          key={requirement.id}
          codes={taken ? [taken.code] : (singleCourses(requirement) ?? [])}
          status={taken?.status}
          onMove={onMove}
        />
      );
    })}
  </View>
);

function Body({ requirement, ...shared }: Shared & { requirement: Requirement }) {
  const t = useText(text);
  const { kind, courses, needs, children, chosen } = requirement;
  if (kind === "courses") {
    return (
      <View>
        {courses.map(({ code, status }, i) => (
          <CourseLine key={`${code} ${i}`} codes={[code]} status={status} onMove={shared.onMove} />
        ))}
        <CourseNeeds needs={needs} />
      </View>
    );
  }
  if (kind === "one") {
    return children.map((child, i) => (
      <Part
        key={child.id}
        requirement={child}
        note={i === chosen && courses.length > 0 ? t.yours : undefined}
        {...shared}
      />
    ));
  }
  const { required, others, checks } = arrange(children);
  return (
    <>
      {required.length > 0 && <Singles requirements={required} onMove={shared.onMove} />}
      {others.map((child) => (
        <Part key={child.id} requirement={child} {...shared} />
      ))}
      {checks.length > 0 && <Checks checks={checks} />}
    </>
  );
}

function Part({
  requirement,
  note,
  ...shared
}: Shared & { requirement: Requirement; note?: string }) {
  const nameOf = useRequirementName();
  const { bg } = useColors();
  return (
    <View style={[styles.part, { backgroundColor: bg }]}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Words weight={600}>{nameOf(requirement)}</Words>
          {note && (
            <Words size={14} mute>
              {note}
            </Words>
          )}
        </View>
        <Amount amounts={[requirement]} plain={shared.plain} />
      </View>
      <Body requirement={requirement} {...shared} />
    </View>
  );
}

function Checks({ checks }: { checks: readonly string[] }) {
  const t = useText(text);
  return (
    <View style={{ gap: 4 }}>
      <Heading level={3}>{t.checks}</Heading>
      {[...new Set(checks)].map((check) => (
        <Words key={check} mute>
          {check}
        </Words>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  part: { gap: 6, padding: 14, borderRadius: 12 },
});
