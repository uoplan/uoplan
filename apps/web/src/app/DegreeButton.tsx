import { useLoaded } from "./data.ts";
import { usePlanner } from "./planner.ts";
import { shortTitle } from "./programs.ts";
import { useKept } from "./useKept.ts";
import css from "./DegreeButton.module.css";
import { defineText, useText } from "./text.ts";
import { LinkButton } from "../ui/Button.tsx";

const text = defineText({
  en: { set: "Set your degree", yours: "Your degree" },
  fr: { set: "Choisir votre programme", yours: "Votre programme" },
});

/** "Computer Science, 2025": the student's program, or a call to choose one. */
export function DegreeButton() {
  const t = useText(text);
  const degree = usePlanner((s) => s.degree);
  const slug = degree?.programs[0];
  const { value } = useLoaded(`${slug} ${degree?.year}`, async (data) =>
    slug ? (await data.programs(degree.year)).find((p) => p.slug === slug) : undefined,
  );
  // Another year of it has the same name.
  const last = useKept(value);
  const program = last?.slug === slug ? last : undefined;
  const label = degree ? `${program ? shortTitle(program.title) : t.yours}, ${degree.year}` : t.set;
  return (
    <LinkButton to="/degree" icon="degree" className={css.button} title={label}>
      <span>{label}</span>
    </LinkButton>
  );
}
