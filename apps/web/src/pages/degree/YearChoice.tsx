import { useRef, useState } from "react";
import { resize } from "../../app/motion.ts";
import { useData } from "../../app/data.ts";
import { defineText, useText } from "../../app/text.ts";
import { Button } from "../../ui/Button.tsx";
import { Choice } from "../../ui/Choice.tsx";
import css from "./YearChoice.module.css";

const text = defineText({
  en: { earlier: "Earlier years" },
  fr: { earlier: "Années précédentes" },
});

const RECENT = 4;

interface Props {
  label: string;
  hideLabel?: boolean;
  year: number;
  onChoose: (year: number) => void;
}

/** The catalogue years, of which the last few show at first. */
export function YearChoice({ label, hideLabel, year, onChoose }: Props) {
  const t = useText(text);
  const data = useData();
  const [showsAll, setShowsAll] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const known = data?.index.programYears.map((y) => y.year) ?? [];
  const years = [...new Set([...known, year])].sort((a, b) => b - a);
  const isEarlier = !years.slice(0, RECENT).includes(year);
  const shown = showsAll || isEarlier ? years : years.slice(0, RECENT);
  return (
    <div ref={box} className={css.years}>
      <Choice
        label={label}
        hideLabel={hideLabel}
        columns={RECENT}
        options={shown.map((y) => [y, String(y)] as const)}
        value={year}
        onChoose={onChoose}
      />
      {shown.length < years.length && (
        <Button look="quiet" onClick={() => resize(box.current, () => setShowsAll(true))}>
          {t.earlier}
        </Button>
      )}
    </div>
  );
}
