import { useRef } from "react";
import type { ReactNode } from "react";
import { Failed } from "../../app/Failed.tsx";
import type { Loaded } from "../../app/data.ts";
import { Page } from "../../app/Page.tsx";
import { defineText, useText } from "../../app/text.ts";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { BesideTimetable } from "../courses/Chosen.tsx";
import css from "./Compare.module.css";
import { CompareTable } from "./CompareTable.tsx";
import { GradeSpread } from "./GradeSpread.tsx";
import { headline, headlineText } from "./headline.ts";
import { Kinds } from "./Kinds.tsx";
import { MOST } from "./what.ts";

const text = defineText({
  en: {
    title: "Compare",
    empty: "Choose two or more to see them side by side.",
    full: `You can compare ${MOST} at a time.`,
  },
  fr: {
    title: "Comparer",
    empty: "Choisissez-en au moins deux pour les voir côte à côte.",
    full: `Vous pouvez en comparer ${MOST} à la fois.`,
  },
});

export interface KindProps {
  ids: string[];
  onChange: (ids: string[]) => void;
}

export interface Item {
  /** As in the address. */
  id: string;
  name: string;
  average: number;
  counts: readonly number[];
}

interface Props<T extends Item> extends KindProps {
  loaded: Loaded<T[]>;
  titleOf: (item: T) => ReactNode;
  rows: readonly (readonly [label: string, values: readonly ReactNode[]])[];
  picker: ReactNode;
  /** In place of the spread of grades. */
  chart?: ReactNode;
}

/** The part all comparisons share: a sentence, a chart, a table, and a field to add more. */
export function Comparison<T extends Item>(props: Props<T>) {
  const { ids, onChange, loaded, titleOf, rows, picker, chart } = props;
  const t = useText(text);
  const words = useText(headlineText);
  const field = useRef<HTMLDivElement>(null);
  const { value, failed, retry } = loaded;
  const title = (value && headline(words, value)) ?? t.title;
  const items = value ?? [];
  return (
    <Page title={title}>
      <Kinds />
      <h1 className={css.title}>{title}</h1>
      <BesideTimetable>
        {failed && <Failed retry={retry} />}
        {!value && !failed && (
          <div className={css.cards}>
            <Skeleton height={320} />
            <Skeleton height={320} />
          </div>
        )}
        {items.length > 0 && (
          <div className={css.cards} data-many={items.length > 2 || undefined}>
            {chart ?? <GradeSpread items={items} />}
            <CompareTable
              items={items.map((item) => ({ id: item.id, name: item.name, title: titleOf(item) }))}
              rows={rows}
              onRemove={(id) => {
                onChange(ids.filter((other) => other !== id));
                // Its button goes, and the focus with it.
                field.current?.querySelector("input")?.focus({ preventScroll: true });
              }}
            />
          </div>
        )}
        <div className={css.add} ref={field}>
          {value && items.length < 2 && <p className="mute">{t.empty}</p>}
          {ids.length < MOST ? picker : <p className="mute">{t.full}</p>}
        </div>
      </BesideTimetable>
    </Page>
  );
}
