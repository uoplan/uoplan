import { DegreeSheet } from "../screens/degree/DegreeSheet";
import { openSheet } from "../state/overlay";
import { usePlanner } from "../state/planner";
import { defineText, useText } from "../state/text";
import { Button } from "../ui/Button";

const text = defineText({
  en: { set: "Set your degree", yours: "Your degree" },
  fr: { set: "Choisir votre programme", yours: "Votre programme" },
});

export function DegreeButton() {
  const t = useText(text);
  const degree = usePlanner((s) => s.degree);
  return (
    <Button
      iconOnly
      icon="degree"
      iconSize={20}
      title={degree ? t.yours : t.set}
      onPress={() => openSheet(<DegreeSheet />)}
    />
  );
}
