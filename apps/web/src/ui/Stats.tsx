import css from "./Stats.module.css";

/** Large numbers side by side, each with what it is. Leaves out those without a value. */
export const Stats = ({
  items,
}: {
  items: readonly (readonly [label: string, value: string])[];
}) => (
  <dl className={css.stats}>
    {items
      .filter(([, value]) => value)
      .map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
  </dl>
);
