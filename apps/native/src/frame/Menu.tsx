import { SCHOOLS } from "@uoplan/data/school";
import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { setCounted, useCounted } from "../state/analytics";
import { closeSheet } from "../state/overlay";
import { restart, school } from "../state/planner";
import { openSite, writeToUs } from "../state/links";
import { defineText, setLanguage, useLanguage, useText } from "../state/text";
import { setTheme, useColors, useTheme } from "../state/theme";
import { Choice } from "../ui/Choice";
import { Sheet } from "../ui/Sheet";
import { Words } from "../ui/Words";

const text = defineText({
  en: {
    menu: "Menu",
    school: "School",
    language: "Language",
    appearance: "Appearance",
    device: "Auto",
    light: "Light",
    dark: "Dark",
    dates: "Important dates",
    trends: "Grade trends",
    news: "What’s new",
    feedback: "Send feedback",
    support: "Support uoplan",
    privacy: "Privacy",
    count: "Share usage counts",
    countWhy: "Which screens are used. Never what you plan.",
    on: "On",
    off: "Off",
  },
  fr: {
    menu: "Menu",
    school: "Université",
    language: "Langue",
    appearance: "Apparence",
    device: "Auto",
    light: "Clair",
    dark: "Sombre",
    dates: "Dates importantes",
    trends: "Évolution des notes",
    news: "Nouveautés",
    feedback: "Donner votre avis",
    support: "Soutenir uoplan",
    privacy: "Confidentialité",
    count: "Partager des statistiques d’utilisation",
    countWhy: "Les écrans utilisés. Jamais ce que vous planifiez.",
    on: "Oui",
    off: "Non",
  },
});

export function Menu() {
  const t = useText(text);
  const { line } = useColors();
  const router = useRouter();
  const language = useLanguage();
  const theme = useTheme((s) => s.theme);
  const counted = useCounted();
  const links: [string, () => void][] = [
    [t.dates, () => router.push("/important-dates-and-deadlines")],
    ...(school.has.grades ? [[t.trends, () => openSite("/trends")] as [string, () => void]] : []),
    [t.news, () => openSite("/changelog")],
    [t.feedback, writeToUs],
    [t.support, () => openSite("/donate")],
    [t.privacy, () => openSite("/privacy")],
  ];
  return (
    <Sheet title={t.menu}>
      <Choice
        label={t.school}
        options={Object.values(SCHOOLS).map((s) => [s.id, s.shortName] as const)}
        value={school.id}
        onChoose={(id) => {
          if (id === school.id) return;
          closeSheet();
          restart(id);
        }}
      />
      <Choice
        label={t.language}
        options={[
          ["en", "English"],
          ["fr", "Français"],
        ]}
        value={language}
        onChoose={setLanguage}
      />
      <Choice
        label={t.appearance}
        options={[
          ["auto", t.device],
          ["light", t.light],
          ["dark", t.dark],
        ]}
        value={theme ?? "auto"}
        onChoose={(chosen) => setTheme(chosen === "auto" ? null : chosen)}
      />
      <View style={{ paddingTop: 8, borderTopWidth: 1, borderColor: line }}>
        {links.map(([name, open]) => (
          <Pressable
            key={name}
            accessibilityRole="link"
            onPress={() => {
              closeSheet();
              open();
            }}
            style={{ justifyContent: "center", minHeight: 44 }}
          >
            <Words weight={500}>{name}</Words>
          </Pressable>
        ))}
      </View>
      <View style={{ gap: 6 }}>
        <Choice
          label={t.count}
          options={[
            [true, t.on],
            [false, t.off],
          ]}
          value={counted}
          onChoose={setCounted}
        />
        <Words size={14} mute>
          {t.countWhy}
        </Words>
      </View>
    </Sheet>
  );
}
