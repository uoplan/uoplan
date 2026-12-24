import { useEffect, useRef } from "react";
import { defineText, useText } from "../../app/text.ts";
import { IconButton } from "../../ui/Button.tsx";
import { closeSide } from "./side.ts";

const text = defineText({ en: { close: "Close" }, fr: { close: "Fermer" } });

/** The top of a side panel. Takes the focus, and Escape closes it. */
export function PanelHead({ title, sub }: { title: string; sub: string }) {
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
    <header style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
      <div className="grow">
        <h2 ref={ref} tabIndex={-1} style={{ outline: 0 }}>
          {title}
        </h2>
        <p className="mute small">{sub}</p>
      </div>
      <IconButton icon="close" label={t.close} onClick={closeSide} />
    </header>
  );
}
