import type { Requirement } from "@uoplan/degree";
import { animate } from "../../app/motion.ts";
import { usePlanner } from "../../app/planner.ts";
import { countToward } from "../../app/studied.ts";
import { defineText, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import css from "./MovePlaces.module.css";
import { useRequirementName } from "./Requirements.tsx";
import { places, singleCourses } from "./requirementText.ts";
import { editDegree } from "./useDegree.ts";

const text = defineText({
  en: {
    title: (code: string) => `What should ${code} count toward?`,
    sub: "Choose another requirement if your faculty agreed to it.",
    best: "The best fit",
    bestSub: "uoplan decides",
    instead: (code: string) => `In place of ${code}`,
  },
  fr: {
    title: (code) => `Pour quoi ${code} doit-il compter ?`,
    sub: "Choisissez une autre exigence si votre faculté l’a acceptée.",
    best: "Le meilleur choix",
    bestSub: "uoplan décide",
    instead: (code) => `À la place de ${code}`,
  },
});

interface Props {
  code: string;
  requirements: readonly Requirement[];
  onClose: () => void;
}

/** Counts a course toward the requirement the student chooses. */
export function MovePlaces({ code, requirements, onClose }: Props) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const assigned = usePlanner((s) => s.degree?.assigned[code]) ?? null;
  const now = (place: Requirement) => place.courses.some((course) => course.code === code);
  const all = places(requirements);
  const options = [
    { id: null, name: t.best, sub: t.bestSub },
    ...all
      .filter((place) => !singleCourses(place))
      .map((place) => ({ id: place.id, name: nameOf(place), sub: "" })),
    ...all.flatMap((place) => {
      const [only] = singleCourses(place) ?? [];
      const isOpen = only && (!place.complete || (now(place) && only !== code));
      return isOpen ? [{ id: place.id, name: t.instead(only), sub: "" }] : [];
    }),
  ];
  const choose = (id: string | null) => {
    animate("swap", () => {
      editDegree((degree) => countToward(degree, code, id));
      onClose();
    });
  };
  return (
    <section className={css.panel}>
      <h4>{t.title(code)}</h4>
      <p className="mute small">{t.sub}</p>
      <ul className={css.places}>
        {options.map(({ id, name, sub }) => {
          const isChosen = assigned ? id === assigned : id === null;
          return (
            <li key={id ?? ""}>
              <button type="button" aria-pressed={isChosen} onClick={() => choose(id)}>
                <span className="grow">
                  {name}
                  {sub && <span className="mute small"> {sub}</span>}
                </span>
                {isChosen && <Icon name="check" />}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
