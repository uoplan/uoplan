import { useLoaded } from "./data.ts";
import { openOverlay } from "./overlay.ts";
import { usePlanner } from "./planner.ts";
import css from "./DegreeButton.module.css";
import { defineText, useText } from "./text.ts";
import { Button } from "../ui/Button.tsx";

const text = defineText({
  en: { set: "Set your degree", yours: "Your degree" },
  fr: { set: "Choisir votre programme", yours: "Votre programme" },
});

/** "Computer Science, 2025": the student's program, or a call to choose one. */
export function DegreeButton() {
  const t = useText(text);
  const degree = usePlanner((s) => s.degree);
  const slug = degree?.programs[0];
  const { value: program } = useLoaded(`${slug} ${degree?.year}`, async (data) =>
    slug ? (await data.programs(degree.year)).find((p) => p.slug === slug) : undefined,
  );
  const label = degree ? `${program ? shortTitle(program.title) : t.yours}, ${degree.year}` : t.set;
  return (
    <Button icon="degree" className={css.button} title={label} onClick={() => openOverlay({ show: "degree" })}>
      <span>{label}</span>
    </Button>
  );
}

/** "Honours Bachelor of Science in Computer Science" → "Computer Science" */
const shortTitle = (title: string): string =>
  title.replace(/^.*\b(?:Bachelor|Baccalauréat|Major|Minor)\b.*?\b(?:in|en)\s+/, "");
