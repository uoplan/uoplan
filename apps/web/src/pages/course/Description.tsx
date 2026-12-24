import { useRef, useState } from "react";
import { resize } from "../../app/motion.ts";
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
  const ref = useRef<HTMLDivElement>(null);
  if (children.length < 50) return <p className="mute">{children}</p>;
  const toggle = () => resize(ref.current, () => setOpen(!open));
  return (
    <div ref={ref}>
      {open ? (
        <div className={css.whole}>
          <p>
            <CourseText>{children}</CourseText>
          </p>
          {/* It takes the place of the one that was used, so it keeps the focus too. */}
          {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- see above */}
          <button type="button" aria-expanded autoFocus onClick={toggle}>
            {t.less}
          </button>
        </div>
      ) : (
        <button type="button" aria-expanded={false} className={css.line} onClick={toggle}>
          <span>{children}</span>
          <b>{t.more}</b>
        </button>
      )}
    </div>
  );
}
