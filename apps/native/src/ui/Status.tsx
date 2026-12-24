import type { Section } from "@uoplan/data/schema";
import { defineText, useText } from "../state/text";
import { useCourseColors } from "../state/theme";
import { Words } from "./Words";

const text = defineText({
  en: { full: "Full", waitlist: "Waitlist", closed: "Closed" },
  fr: { full: "Complète", waitlist: "Liste d’attente", closed: "Fermée" },
});

/** Why a section cannot be taken right now. */
export function Status({ status }: { status: NonNullable<Section["status"]> }) {
  const t = useText(text);
  const [background, ink] = useCourseColors()(2);
  return (
    <Words
      size={13}
      weight={600}
      color={ink}
      style={{
        overflow: "hidden",
        paddingVertical: 2,
        paddingHorizontal: 8,
        borderRadius: 8,
        backgroundColor: background,
      }}
    >
      {t[status]}
    </Words>
  );
}
