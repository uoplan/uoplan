import type { ReactNode } from "react";
import { defineText, useText } from "../../app/text.ts";
import { IconButton } from "../../ui/Button.tsx";
import css from "./Compare.module.css";

const text = defineText({
  en: { remove: (name: string) => `Remove ${name}` },
  fr: { remove: (name) => `Retirer ${name}` },
});

export interface Compared {
  id: string;
  name: string;
  /** The name as a link to its page. */
  title: ReactNode;
}

interface Props {
  items: readonly Compared[];
  /** A value for each item. Rows where nobody has one are left out. */
  rows: readonly (readonly [label: string, values: readonly ReactNode[]])[];
  onRemove: (id: string) => void;
}

/** What is compared in columns, and what about them in rows. */
export function CompareTable({ items, rows, onRemove }: Props) {
  const t = useText(text);
  return (
    <section className={`card ${css.table}`}>
      <table data-many={items.length > 2 || undefined}>
        <thead>
          <tr>
            <td aria-hidden="true" />
            {items.map(({ id, name, title }) => (
              <th key={id} scope="col">
                <span className={css.item}>
                  <span className="grow">{title}</span>
                  <IconButton
                    icon="close"
                    size={16}
                    look="quiet"
                    label={t.remove(name)}
                    onClick={() => onRemove(id)}
                  />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            .filter(([, values]) => values.some(Boolean))
            .map(([label, values]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {items.map(({ id }, i) => (
                  <td key={id}>{values[i] || <span className="mute">–</span>}</td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </section>
  );
}
