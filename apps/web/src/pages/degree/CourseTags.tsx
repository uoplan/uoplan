import { defineText, useText } from "../../app/text.ts";
import { Icon } from "../../ui/Icon.tsx";
import css from "./CourseTags.module.css";

const text = defineText({
  en: { remove: (code: string) => `Remove ${code}` },
  fr: { remove: (code) => `Retirer ${code}` },
});

/** Chosen courses, each of which goes away when pressed. */
export function CourseTags({
  codes,
  onRemove,
  slots = 0,
}: {
  codes: readonly string[];
  onRemove: (position: number) => void;
  /** Places shown as open until there are this many. */
  slots?: number;
}) {
  const t = useText(text);
  if (codes.length === 0 && slots === 0) return null;
  return (
    <ul className={css.tags}>
      {codes.map((code, i) => (
        // The same course can be there twice. Its place is no key: the others would come anew.
        <li key={`${code} ${codes.slice(0, i).filter((c) => c === code).length}`}>
          <button type="button" aria-label={t.remove(code)} onClick={() => onRemove(i)}>
            {code}
            <Icon name="close" size={14} />
          </button>
        </li>
      ))}
      {Array.from({ length: Math.max(0, slots - codes.length) }, (_, i) => (
        <li key={slots - i} aria-hidden="true" className={css.slot} />
      ))}
    </ul>
  );
}
