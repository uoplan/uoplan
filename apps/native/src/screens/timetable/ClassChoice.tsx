import { classType } from "@site/app/classTypes";
import { listOf } from "@site/app/patterns";
import type { People, Section } from "@uoplan/data/schema";
import type { Swap } from "@uoplan/planner";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { planner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Fold } from "../../ui/Fold";
import { Toggle } from "../../ui/Toggle";
import { Words } from "../../ui/Words";
import { SectionDetails } from "./SectionDetails";

const text = defineText({
  en: {
    change: "Change",
    changeOf: (type: string) => `Change the ${type.toLowerCase()}`,
    moves: (courses: string) => `Moves ${courses}`,
    more: (n: number) => `Show ${n} more`,
    fewer: "Show fewer",
    unfit: (n: number) => `${n} not available`,
    unfitWhy: "Full, overlapping your other classes, or ruled out by your preferences.",
    noFit: "Does not fit",
  },
  fr: {
    change: "Changer",
    changeOf: (type) => `Changer : ${type.toLowerCase()}`,
    moves: (courses) => `Déplace ${courses}`,
    more: (n) => `En afficher ${n} de plus`,
    fewer: "En afficher moins",
    unfit: (n) => (n > 1 ? `${n} non disponibles` : `${n} non disponible`),
    unfitWhy: "Complètes, en conflit avec vos autres cours ou exclues par vos préférences.",
    noFit: "N’entre pas dans l’horaire",
  },
});

interface Props {
  code: string;
  type: string;
  /** Those of the whole course. */
  sections: readonly Section[];
  people: People;
  mine: string | undefined;
  /** `undefined` while loading, `null` when the section does not fit. */
  swapFor: (id: string) => Swap | null | undefined;
}

const FEW = 5;

/** The lecture, say: when it is, and when it could be instead. */
export function ClassChoice({ code, type, sections, people, mine, swapFor }: Props) {
  const t = useText(text);
  const language = useLanguage();
  const { bg, line, faint } = useColors();
  const [isOpen, setOpen] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  const [showsUnfit, setShowsUnfit] = useState<boolean>();
  const name = classType(language, type);
  const current = sections.find((s) => s.type === type && s.id === mine);
  const others = sections
    .filter((s) => s.type === type && s !== current)
    .map((section) => ({ section, swap: swapFor(section.id) }));
  const fitting = others.filter((o) => o.swap);
  const unfit = others.filter((o) => o.swap === null);
  // With nothing to choose from, the reason is what one came for.
  const hasUnfitOpen = showsUnfit ?? fitting.length === 0;
  const details = { code, people };
  return (
    <View>
      <View style={styles.class}>
        {current ? (
          <SectionDetails {...details} section={current} name={name} />
        ) : (
          <View style={{ flex: 1 }}>
            <Words size={15} mute>
              {name}
            </Words>
            <Words weight={600}>{t.noFit}</Words>
          </View>
        )}
        {others.length > 0 && (
          <Toggle
            title={t.change}
            accessibilityLabel={t.changeOf(name)}
            isOpen={isOpen}
            onPress={() => setOpen(!isOpen)}
          />
        )}
      </View>
      <Fold open={isOpen}>
        <View style={styles.others}>
          {fitting.slice(0, showsAll ? undefined : FEW).map(({ section, swap }) => (
            <Pressable
              key={section.id}
              accessibilityRole="button"
              onPress={() => {
                if (swap) void planner.take(code, swap);
                setOpen(false);
              }}
              style={({ pressed }) => [
                styles.option,
                {
                  backgroundColor: pressed ? faint : bg,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                },
              ]}
            >
              <SectionDetails
                {...details}
                section={section}
                note={
                  swap && swap.moves.length > 0 ? t.moves(listOf(language, swap.moves)) : undefined
                }
              />
            </Pressable>
          ))}
          {fitting.length > FEW && (
            <Toggle
              mute
              title={showsAll ? t.fewer : t.more(fitting.length - FEW)}
              isOpen={showsAll}
              onPress={() => setShowsAll(!showsAll)}
            />
          )}
          {unfit.length > 0 && (
            <Toggle
              mute
              title={t.unfit(unfit.length)}
              isOpen={hasUnfitOpen}
              onPress={() => setShowsUnfit(!hasUnfitOpen)}
            />
          )}
          {unfit.length > 0 && hasUnfitOpen && (
            <>
              <Words size={14} mute>
                {t.unfitWhy}
              </Words>
              {unfit.map(({ section }) => (
                <View key={section.id} style={[styles.option, { borderColor: line }]}>
                  <SectionDetails {...details} mute section={section} />
                </View>
              ))}
            </>
          )}
        </View>
      </Fold>
    </View>
  );
}

const styles = StyleSheet.create({
  class: { flexDirection: "row", alignItems: "center", gap: 12 },
  others: { gap: 6, paddingTop: 12 },
  option: {
    flexDirection: "row",
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 12,
  },
});
