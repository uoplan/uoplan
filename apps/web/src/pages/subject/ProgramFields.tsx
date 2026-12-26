import type { ProgramSummary } from "@uoplan/data/schema";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useId } from "react";
import { useHere } from "../../app/place.ts";
import { defineText, useLanguage, useText } from "../../app/text.ts";
import { Fold } from "../../ui/Fold.tsx";
import { Icon } from "../../ui/Icon.tsx";
import type { Field } from "./fields.ts";
import { fieldsOf } from "./fields.ts";
import css from "./ProgramFields.module.css";

const text = defineText({
  en: {
    options: (n: number) => `${n} ${n === 1 ? "option" : "options"}`,
    programs: (n: number) => `${n} programs`,
  },
  fr: {
    options: (n) => `${n} ${n === 1 ? "option" : "options"}`,
    programs: (n) => `${n} programmes`,
  },
});

/** More than these in a line are only counted. */
const NAMED = 3;

interface Props {
  programs: readonly ProgramSummary[];
  /** Instead of going to the page of the program. */
  onPick?: (slug: string) => void;
}

/** One row for each field, which opens to every way to study it. */
export function ProgramFields({ programs, onPick }: Props) {
  const fields = fieldsOf(programs, useLanguage());
  const half = Math.ceil(fields.length / 2);
  return (
    <div className={css.columns}>
      {[fields.slice(0, half), fields.slice(half)]
        .filter((column) => column.length > 0)
        .map((column) => (
          <ul key={column[0].name}>
            {column.map((field) => (
              <li key={field.name} className={css.field}>
                <Row field={field} onPick={onPick} />
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}

function Row({ field, onPick }: { field: Field; onPick: Props["onPick"] }) {
  const t = useText(text);
  const id = useId();
  const [open, setOpen] = useHere(`open ${field.name}`, false);
  const { name, slug, ways, options } = field;
  const all = [...ways, ...options];
  const only = slug ?? (all.length === 1 ? all[0].slug : undefined);
  // A field with the name of its degree need not say it twice.
  const named = ways.filter((way) => way.label !== name);
  const sub =
    ways.length > NAMED
      ? t.programs(all.length)
      : [
          ...named.map((way) => way.label),
          ...(options.length > 0 ? [t.options(options.length)] : []),
        ].join(", ");
  const title = (
    <span className="grow">
      <b>{name}</b>
      {sub && <span>{sub}</span>}
    </span>
  );
  // With nothing to choose from, the row is the program.
  if (only) {
    return (
      <Program className={css.head} slug={only} onPick={onPick}>
        {title}
      </Program>
    );
  }
  return (
    <>
      <button
        type="button"
        className={css.head}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {title}
        <Icon name="down" size={16} />
      </button>
      <div id={id}>
        <Fold open={open}>
          <ul className={css.ways}>
            {all.map((way) => (
              <li key={way.slug}>
                <Program className={css.way} slug={way.slug} onPick={onPick}>
                  <span className="grow">{way.label}</span>
                </Program>
              </li>
            ))}
          </ul>
        </Fold>
      </div>
    </>
  );
}

interface ProgramProps {
  slug: string;
  className: string;
  onPick: Props["onPick"];
  children: ReactNode;
}

function Program({ slug, className, onPick, children }: ProgramProps) {
  const content = (
    <>
      {children}
      <Icon name="right" size={16} />
    </>
  );
  return onPick ? (
    <button type="button" className={className} onClick={() => onPick(slug)}>
      {content}
    </button>
  ) : (
    <Link to="/explore/program/$" params={{ _splat: slug }} className={className}>
      {content}
    </Link>
  );
}
