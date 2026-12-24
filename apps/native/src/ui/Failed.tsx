import { useRouter } from "expo-router";
import { View } from "react-native";
import { defineText, useText } from "../state/text";
import { Button } from "./Button";
import { Card } from "./Card";
import { Heading, Words } from "./Words";

const text = defineText({
  en: {
    failed: "This did not load",
    why: "Check your connection, then try again.",
    retry: "Try again",
    missing: "There is nothing here",
    moved: "The address may be mistyped, or the page may be gone.",
    home: "Go to your timetable",
  },
  fr: {
    failed: "Le chargement a échoué",
    why: "Vérifiez votre connexion, puis réessayez.",
    retry: "Réessayer",
    missing: "Il n’y a rien ici",
    moved: "L’adresse contient peut-être une erreur, ou la page n’existe plus.",
    home: "Aller à votre horaire",
  },
});

/** In place of something that could not load. */
export function Failed({ retry }: { retry: () => void }) {
  const t = useText(text);
  return (
    <Card accessibilityRole="alert">
      <Heading>{t.failed}</Heading>
      <Words mute>{t.why}</Words>
      <View style={{ flexDirection: "row" }}>
        <Button look="primary" title={t.retry} onPress={retry} />
      </View>
    </Card>
  );
}

export function NotFound() {
  const t = useText(text);
  const router = useRouter();
  return (
    <Card>
      <Heading level={1}>{t.missing}</Heading>
      <Words mute>{t.moved}</Words>
      <View style={{ flexDirection: "row" }}>
        <Button look="primary" title={t.home} onPress={() => router.dismissTo("/")} />
      </View>
    </Card>
  );
}
