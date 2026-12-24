import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useKept } from "../app/useKept.ts";
import css from "./Fold.module.css";

/** As long as the movement in the styles. */
const CLOSING = 300;

/** Opens and closes at its real height, so that the page never jumps. */
export function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(open);
  // What is open from the start is just there.
  const [moves, setMoves] = useState(!open);
  // What goes is still seen while it goes.
  const kept = useKept(open ? children : undefined);
  if (open && !shown) setShown(true);
  if (!open && !moves) setMoves(true);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setShown(false), CLOSING);
    return () => clearTimeout(timer);
  }, [open]);
  if (!open && !shown) return null;
  return (
    <div
      className={css.fold}
      data-open={open || undefined}
      data-moves={moves || undefined}
      inert={!open}
    >
      <div>{kept}</div>
    </div>
  );
}
