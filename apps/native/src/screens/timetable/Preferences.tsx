import { dayName, time } from "@site/app/format";
import type { Priority, Preferences as Values } from "@uoplan/planner";
import { Pressable, StyleSheet, View } from "react-native";
import { school } from "../../state/data";
import { planner, usePlanner } from "../../state/planner";
import { defineText, useLanguage, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Button } from "../../ui/Button";
import { Choice } from "../../ui/Choice";
import { Sheet } from "../../ui/Sheet";
import { Heading, Words } from "../../ui/Words";
import { BlockedTimes } from "./BlockedTimes";

const text = defineText({
  en: {
    title: "Preferences",
    sub: "Used every time we arrange your week",
    matters: "What matters most",
    order: "Choose in order. The first counts most.",
    aims: {
      daysOff: "Days off",
      goodBreaks: "Good breaks",
      professors: "Better-rated professors",
      grades: "Higher grades",
    },
    earliest: "Earliest start",
    latest: "Latest finish",
    any: "Any",
    daysOff: "Days off",
    language: "Suggest courses in",
    either: "Either",
    where: "Where",
    campus: "Campus",
    online: "Online",
    full: "Full sections",
    hide: "Hide",
    show: "Show",
    never: "Never suggest",
    again: (code: string) => `Suggest ${code} again`,
  },
  fr: {
    title: "Préférences",
    sub: "Utilisées chaque fois que nous organisons votre semaine",
    matters: "Le plus important",
    order: "Choisissez dans l’ordre. Le premier compte le plus.",
    aims: {
      daysOff: "Jours libres",
      goodBreaks: "Bonnes pauses",
      professors: "Professeurs mieux notés",
      grades: "Notes plus élevées",
    },
    earliest: "Début au plus tôt",
    latest: "Fin au plus tard",
    any: "Libre",
    daysOff: "Jours libres",
    language: "Suggérer des cours en",
    either: "Les deux",
    where: "Lieu",
    campus: "Campus",
    online: "En ligne",
    full: "Sections complètes",
    hide: "Cacher",
    show: "Montrer",
    never: "Ne jamais suggérer",
    again: (code) => `Suggérer ${code} de nouveau`,
  },
});

const PRIORITIES: Priority[] = ["daysOff", "goodBreaks", "professors", "grades"];

/** Takes a value out of the list, or adds it at the end. */
const flip = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

export function Preferences() {
  const t = useText(text);
  const language = useLanguage();
  const values = usePlanner((s) => s.preferences);
  const { earliest, latest, daysOff, place, includeFull, never } = values;
  const set = (changes: Partial<Values>) => void planner.prefer(changes);
  const clock = (minutes: number[]) =>
    [[undefined, t.any], ...minutes.map((m) => [m, time(m)] as const)] as const;
  return (
    <Sheet tall title={t.title} sub={t.sub}>
      <Priorities />
      <Choice
        label={t.earliest}
        options={clock([540, 600, 690])}
        value={earliest}
        onChoose={(chosen) => set({ earliest: chosen })}
      />
      <Choice
        label={t.latest}
        options={clock([870, 960, 1050])}
        value={latest}
        onChoose={(chosen) => set({ latest: chosen })}
      />
      <Choice
        label={t.daysOff}
        options={[0, 1, 2, 3, 4].map((d) => [d, dayName(language, d, "short")] as const)}
        value={daysOff}
        onChoose={(day) => set({ daysOff: flip(daysOff, day) })}
      />
      <BlockedTimes />
      <Choice
        label={t.where}
        options={[
          [undefined, t.either],
          ["campus", t.campus],
          ["online", t.online],
        ]}
        value={place}
        onChoose={(chosen) => set({ place: chosen })}
      />
      <Choice
        label={t.full}
        options={[
          [false, t.hide],
          [true, t.show],
        ]}
        value={includeFull}
        onChoose={(chosen) => set({ includeFull: chosen })}
      />
      {school.has.languageTwins && (
        <Choice
          label={t.language}
          options={[
            [undefined, t.either],
            ["en", "English"],
            ["fr", "Français"],
          ]}
          value={values.language}
          onChoose={(chosen) => set({ language: chosen })}
        />
      )}
      {never.length > 0 && (
        <View>
          <Heading level={3}>{t.never}</Heading>
          {never.map((code) => (
            <View key={code} style={styles.never}>
              <Words>{code}</Words>
              <Button
                iconOnly
                look="quiet"
                icon="close"
                title={t.again(code)}
                onPress={() => set({ never: flip(never, code) })}
              />
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}

function Priorities() {
  const t = useText(text);
  const colors = useColors();
  const { priorities } = usePlanner((s) => s.preferences);
  return (
    <View style={{ gap: 6 }}>
      <Heading level={3}>{t.matters}</Heading>
      <View style={styles.aims}>
        {PRIORITIES.filter((aim) => aim !== "grades" || school.has.grades).map((aim) => {
          const at = priorities.indexOf(aim);
          const isOn = at >= 0;
          return (
            <Pressable
              key={aim}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isOn }}
              onPress={() => void planner.prefer({ priorities: flip(priorities, aim) })}
              style={[
                styles.aim,
                {
                  borderColor: isOn ? "transparent" : colors.line,
                  backgroundColor: isOn ? colors.soft : undefined,
                },
              ]}
            >
              <Words size={15} weight={600} color={isOn ? colors.accent : undefined}>
                {isOn && `${at + 1}. `}
                {t.aims[aim]}
              </Words>
            </Pressable>
          );
        })}
      </View>
      <Words size={14} mute>
        {t.order}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  aims: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  aim: {
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
  never: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
