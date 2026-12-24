import { useState } from "react";
import { CourseText } from "../../app/CourseText.tsx";
import { defineText, useText } from "../../app/text.ts";
import css from "./Description.module.css";

const text = defineText({
  en: { more: "Read more", less: "Show less" },
  fr: { more: "Lire la suite", less: "Réduire" },
});

/** The catalogue's description: a line of it, as most people know what they came for. */
export function Description({ children }: { children: string }) {
  const t = useText(text);
  const [open, setOpen] = useState(false);
  if (children.length < 50) return <p className="mute">{children}</p>;
  if (!open) {
    return (
      <button
        type="button"
        aria-expanded={false}
        className={css.line}
        onClick={() => setOpen(true)}
      >
        <span>{children}</span>
        <b>{t.more}</b>
      </button>
    );
  }
  return (
    <div className={css.whole}>
      <p>
        <CourseText>{children}</CourseText>
      </p>
      {/* It takes the place of the one that was used, so it keeps the focus too. */}
      <button type="button" aria-expanded autoFocus onClick={() => setOpen(false)}>
        {t.less}
      </button>
    </div>
  );
}
