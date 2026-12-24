import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { defineText, useText } from "../../app/text.ts";
import { IconButton } from "../../ui/Button.tsx";
import css from "./PanelHead.module.css";
import { closeSide } from "./side.ts";

const text = defineText({ en: { close: "Close" }, fr: { close: "Fermer" } });

interface Props {
  title: string;
  sub: ReactNode;
  /** The number of the course colour it is in. */
  color?: number;
}

/** The top of a side panel. Takes the focus, and Escape closes it. */
export function PanelHead({ title, sub, color }: Props) {
  const t = useText(text);
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) closeSide();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <header className={`${css.head} ${color === undefined ? "" : `${css.tinted} color-${color}`}`}>
      <div className="grow">
        <h2 ref={ref} tabIndex={-1}>
          {title}
        </h2>
        <p className={color === undefined ? "mute small" : "small"}>{sub}</p>
      </div>
      <IconButton icon="close" label={t.close} onClick={closeSide} />
    </header>
  );
}
