import { rating } from "@site/app/format";
import { listOf, patternText } from "@site/app/patterns";
import { sectionTimes } from "@site/app/sections";
import type { People, Section } from "@uoplan/data/schema";
import { termOf } from "@uoplan/data/term";
import { patternOf } from "@uoplan/planner";
import type { Swap } from "@uoplan/planner";
import { Pressable, StyleSheet, View } from "react-native";
import { useTerm } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Status } from "../../ui/Status";
import { Words } from "../../ui/Words";

const text = defineText({
  en: {
    section: (id: string) => `Section ${id}`,
    yours: "Your section",
    stays: "Nothing else moves",
    moves: (courses: string) => `Moves ${courses}`,
    no: "Overlaps the rest, or is ruled out by your preferences",
    usually: "Often taught by",
  },
  fr: {
    section: (id) => `Section ${id}`,
    yours: "Votre section",
    stays: "Rien d’autre ne bouge",
    moves: (courses) => `Déplace ${courses}`,
    no: "Chevauche le reste, ou exclue par vos préférences",
    usually: "Souvent donné par",
  },
});

interface Props {
  code: string;
  section: Section;
  people: People;
  mine: boolean;
  /** `undefined` while loading, `null` when it does not fit. */
  swap: Swap | null | undefined;
  onTake: (swap: Swap) => void;
}

/** One section to choose, with when it meets, who gives it, and what it would move. */
export function SectionOption({ code, section, people, mine, swap, onTake }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const colors = useColors();
  const term = useTerm();
  const [first] = section.meetings;
  const often = term && first ? patternText(language, patternOf(termOf(term, code), first)) : "";
  const professors = (section.professors ?? section.likely ?? []).map((ref) => {
    const [name, stars] = people[ref] ?? [""];
    return stars ? `${name} ${rating(language, stars)}/5` : name;
  });
  const note = mine
    ? t.yours
    : swap === null
      ? t.no
      : swap && (swap.moves.length > 0 ? t.moves(listOf(language, swap.moves)) : t.stays);
  const can = !mine && Boolean(swap);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: mine, disabled: !mine && !swap }}
      disabled={!can}
      onPress={() => swap && onTake(swap)}
      style={[
        styles.option,
        mine
          ? { backgroundColor: colors.soft, borderColor: "transparent" }
          : { borderColor: colors.line },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Words mute={!mine && !swap}>
          <Words weight={600} mute={!mine && !swap}>
            {t.section(section.id)}
          </Words>{" "}
          {[sectionTimes(language, section), often].filter(Boolean).join(", ")}
        </Words>
        {section.topic && <Words>{section.topic}</Words>}
        {section.note && (
          <Words size={14} mute numberOfLines={3}>
            {section.note}
          </Words>
        )}
        {professors.length > 0 && (
          <Words size={14} mute>
            {!section.professors && `${t.usually} `}
            {professors.join(", ")}
          </Words>
        )}
        <Words size={14} mute>
          {note ?? "…"}
        </Words>
      </View>
      {section.status && <Status status={section.status} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
});
