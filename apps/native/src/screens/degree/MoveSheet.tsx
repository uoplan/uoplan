import { countToward } from "@site/app/studied";
import { places, singleCourses } from "@site/pages/degree/requirementText";
import { editDegree } from "@site/pages/degree/useDegree";
import type { Requirement } from "@uoplan/degree";
import { closeSheet } from "../../state/overlay";
import { usePlanner } from "../../state/planner";
import { defineText, useText } from "../../state/text";
import { Row } from "../../ui/Row";
import { Sheet } from "../../ui/Sheet";
import { useRequirementName } from "./Requirements";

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
}

/** Counts a course toward the requirement the student chooses. */
export function MoveSheet({ code, requirements }: Props) {
  const t = useText(text);
  const nameOf = useRequirementName();
  const assigned = usePlanner((s) => s.degree?.assigned[code]) ?? null;
  const all = places(requirements);
  const isHere = (place: Requirement) => place.courses.some((course) => course.code === code);
  const options = [
    { id: null, name: t.best, sub: t.bestSub },
    ...all
      .filter((place) => !singleCourses(place))
      .map((place) => ({ id: place.id, name: nameOf(place), sub: undefined })),
    ...all.flatMap((place) => {
      const [only] = singleCourses(place) ?? [];
      const isOpen = only && (!place.complete || (isHere(place) && only !== code));
      return isOpen ? [{ id: place.id, name: t.instead(only), sub: undefined }] : [];
    }),
  ];
  return (
    <Sheet title={t.title(code)} sub={t.sub}>
      {options.map(({ id, name, sub }) => (
        <Row
          key={id ?? ""}
          title={name}
          sub={sub}
          action={id === assigned ? "check" : undefined}
          onPress={() => {
            editDegree((degree) => countToward(degree, code, id));
            closeSheet();
          }}
        />
      ))}
    </Sheet>
  );
}
