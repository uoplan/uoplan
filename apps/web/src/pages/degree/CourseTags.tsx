import { defineText, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import css from "./DegreeDialog.module.css";

const text = defineText({
  en: { remove: (code: string) => `Remove ${code}` },
  fr: { remove: (code) => `Retirer ${code}` },
});

/** Chosen courses, each of which goes away when pressed. */
export function CourseTags({
  codes,
  onRemove,
}: {
  codes: readonly string[];
  onRemove: (position: number) => void;
}) {
  const t = useText(text);
  if (codes.length === 0) return null;
  return (
    <ul className={css.tags}>
      {codes.map((code, i) => (
        <li key={`${code} ${i}`}>
          <button type="button" aria-label={t.remove(code)} onClick={() => onRemove(i)}>
            {code}
            <Icon name="close" size={14} />
          </button>
        </li>
      ))}
    </ul>
  );
}
