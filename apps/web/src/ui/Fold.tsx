import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useKept } from "../app/useKept.ts";
import css from "./Fold.module.css";

/** As long as the movement in the styles. */
const CLOSING = 300;

interface Props {
  open: boolean;
  children: ReactNode;
  /** The gap of the column it is in: closed, it leaves none behind. */
  gap?: string;
  /** Whether that gap comes after it, for the first of a column. */
  isFirst?: boolean;
  className?: string;
}

/** Opens and closes at its real height, so that the page never jumps. */
export function Fold({ open, children, gap, isFirst, className = "" }: Props) {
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
  const [margin, padding] = isFirst
    ? (["marginBottom", "paddingBottom"] as const)
    : (["marginTop", "paddingTop"] as const);
  return (
    <div
      className={`${css.fold} ${className}`}
      style={gap ? { [margin]: `calc(-1 * ${gap})` } : undefined}
      data-open={open || undefined}
      data-moves={moves || undefined}
      inert={!open}
    >
      <div>{gap ? <div style={{ [padding]: gap }}>{kept}</div> : kept}</div>
    </div>
  );
}
