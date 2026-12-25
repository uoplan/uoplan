import type { ReactNode } from "react";
import { animate } from "../app/motion.ts";
import { useHere } from "../app/place.ts";
import { defineText, useText } from "../app/text.ts";
import css from "./ShowMore.module.css";
import { Button } from "./Button.tsx";

const text = defineText({ en: { more: "Show more" }, fr: { more: "Afficher plus" } });

interface Props {
  total: number;
  /** How many to show at first, and to add each time. */
  step: number;
  children: (shown: number) => ReactNode;
}

/** A long list in steps. Give it a `key` that changes when the list does. */
export function ShowMore({ total, step, children }: Props) {
  const t = useText(text);
  const [shown, setShown] = useHere(`shown ${total} ${step}`, step);
  return (
    <>
      {children(shown)}
      {total > shown && (
        <Button
          className={css.more}
          look="quiet"
          icon="down"
          onClick={() => animate("swap", () => setShown(shown + step))}
        >
          {t.more}
        </Button>
      )}
    </>
  );
}
