import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { defineText, useText } from "../app/text.ts";
import { IconButton } from "./Button.tsx";
import css from "./Dialog.module.css";

const text = defineText({ en: { close: "Close" }, fr: { close: "Fermer" } });

interface Props {
  title: ReactNode;
  /** One line under the title. */
  sub?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}

/** Shown for as long as it is rendered. On a phone it comes up from the bottom. */
export function Dialog({ title, sub, onClose, children, wide }: Props) {
  const t = useText(text);
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      // The browser does this only for a dialog that is still on the page.
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    // The keyboard closes it with Escape, which the browser handles.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <dialog
      ref={ref}
      className={`${css.dialog} ${wide ? css.wide : ""}`}
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className={css.body}>
        <header className={css.head}>
          <div className="grow">
            <h2 id={heading}>{title}</h2>
            {sub && <div className="mute">{sub}</div>}
          </div>
          <IconButton icon="close" label={t.close} onClick={onClose} />
        </header>
        {children}
      </div>
    </dialog>
  );
}
