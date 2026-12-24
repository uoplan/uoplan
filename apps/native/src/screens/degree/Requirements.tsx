import { number } from "@site/app/format";
import { arrange, singleCourses, tidyTitle } from "@site/pages/degree/requirementText";
import type { Requirement } from "@uoplan/degree";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { defineText, plural, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Fold } from "../../ui/Fold";
import { Icon } from "../../ui/Icon";
import { Words } from "../../ui/Words";
import { AmountRing } from "./AmountRing";
import { CourseNeeds } from "./CourseNeeds";
import { Taken, ToTake } from "./Courses";

const text = defineText({
  en: {
    ofCredits: (done: string, total: string) => `${done} of ${total} credits`,
    credit: "credit",
    credits: "credits",
    required: "Required courses",
    list: "Courses from a list",
    electives: "Electives",
    oneOf: "One of these options",
    option: (n: number) => `Option ${n}`,
    part: "More requirements",
    checks: "Check these yourself",
    yours: "Fits your courses best",
  },
  fr: {
    ofCredits: (done, total) => `${done} crédits sur ${total}`,
    credit: "crédit",
    credits: "crédits",
    required: "Cours obligatoires",
    list: "Cours à choisir dans une liste",
    electives: "Cours au choix",
    oneOf: "Une de ces options",
    option: (n) => `Option ${n}`,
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

/** One row per requirement, which opens to show the courses. Every level looks the same. */
export function Requirements({
  requirements,
  ...shared
}: Shared & { requirements: readonly Requirement[] }) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const { required, others, checks } = arrange(requirements);
  return (
    <View>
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
      <Checks checks={checks} plain={shared.plain} />
    </View>
  );
}

const sum = (amounts: readonly Requirement[], part: "credits" | "done" | "planned") =>
  amounts.reduce((all, amount) => all + amount[part], 0);

interface RowProps {
  name: string;
  /** Under the name, after the credits. */
  note?: string;
  plain: boolean;
  /** Whether it shows its courses at once. */
  open?: boolean;
  /** Absent for what has no credits. */
  amounts?: readonly Requirement[];
  children: ReactNode;
}

function Row({ name, note, plain, open = false, amounts = [], children }: RowProps) {
  const t = useText(text);
  const language = useLanguage();
  const { mute } = useColors();
  const [isOpen, setOpen] = useState(open);
  const isComplete = !plain && amounts.length > 0 && amounts.every((amount) => amount.complete);
  const show = (credits: number) => number(language, credits, 2);
  const total = sum(amounts, "credits");
  const covered = sum(amounts, "done") + sum(amounts, "planned");
  const credits = plain
    ? `${show(total)} ${plural(language, total, t.credit, t.credits)}`
    : t.ofCredits(show(covered), show(total));
  const under = [total > 0 && credits, note].filter(Boolean).join(", ");
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setOpen(!isOpen)}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      >
        {!plain && amounts.length > 0 && (
          <AmountRing
            done={sum(amounts, "done")}
            planned={sum(amounts, "planned")}
            total={total}
            isComplete={isComplete}
          />
        )}
        <View style={{ flex: 1 }}>
          <Words weight={600} mute={isComplete}>
            {name}
          </Words>
          {under !== "" && (
            <Words size={14} mute>
              {under}
            </Words>
          )}
        </View>
        <View style={isOpen && { transform: [{ rotate: "180deg" }] }}>
          <Icon name="down" size={16} color={mute} />
        </View>
      </Pressable>
      <Fold open={isOpen}>
        <View style={styles.body}>{children}</View>
      </Fold>
    </View>
  );
}

interface SinglesProps extends Pick<Shared, "onMove"> {
  requirements: readonly Requirement[];
}

/** What is left first, as that is the question. */
function Singles({ requirements, onMove }: SinglesProps) {
  const left = requirements.flatMap((requirement) => {
    const codes = singleCourses(requirement);
    if (!codes) return requirement.needs.map((need) => need.courses);
    return requirement.courses.length === 0 ? [codes] : [];
  });
  const taken = requirements.flatMap((requirement) =>
    requirement.courses.slice(0, singleCourses(requirement) ? 1 : undefined),
  );
  return (
    <>
      <ToTake choices={left} />
      <Taken courses={taken} onMove={onMove} />
    </>
  );
}

function Body({ requirement, plain, onMove }: Shared & { requirement: Requirement }) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const { kind, courses, needs, children, chosen } = requirement;
  if (kind === "courses") {
    return (
      <>
        <CourseNeeds needs={needs} />
        <Taken courses={courses} onMove={onMove} />
      </>
    );
  }
  const { required, others, checks } =
    kind === "one" ? { required: [], others: children, checks: [] } : arrange(children);
  return (
    <>
      <Singles requirements={required} onMove={onMove} />
      {others.map((child, i) => {
        const isYours = kind === "one" && courses.length > 0 && children[chosen ?? 0] === child;
        return (
          <Row
            key={child.id}
            // Options without a name of their own differ in what is in them.
            name={kind === "one" && !tidyTitle(child.title) ? t.option(i + 1) : nameOf(child)}
            note={isYours ? t.yours : undefined}
            plain={plain}
            // One press is enough to see what there is, unless that is a lot.
            open={isYours || others.length < 3}
            amounts={[child]}
          >
            <Body requirement={child} plain={plain} onMove={onMove} />
          </Row>
        );
      })}
      <Checks checks={checks} plain={plain} open />
    </>
  );
}

interface ChecksProps extends Pick<RowProps, "plain" | "open"> {
  checks: readonly string[];
}

function Checks({ checks, ...row }: ChecksProps) {
  const t = useText(text);
  if (checks.length === 0) return null;
  return (
    <Row name={t.checks} {...row}>
      {[...new Set(checks)].map((check) => (
        <Words key={check} mute>
          {check}
        </Words>
      ))}
    </Row>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingVertical: 6 },
  body: { gap: 8, paddingBottom: 12 },
});
