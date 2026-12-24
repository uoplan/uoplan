import { useState } from "react";
import type { ReactNode } from "react";
import { defineText, useText } from "../state/text";
import { Button } from "./Button";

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
  const [shown, setShown] = useState(step);
  return (
    <>
      {children(shown)}
      {total > shown && (
        <Button
          title={t.more}
          style={{ alignSelf: "flex-start" }}
          onPress={() => setShown(shown + step)}
        />
      )}
    </>
  );
}
