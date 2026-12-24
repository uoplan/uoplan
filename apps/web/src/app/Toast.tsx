import { useLocation } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import css from "./Toast.module.css";
import { useLeaving } from "./motion.ts";
import { say, useOverlay } from "./overlay.ts";
import { planner, usePlanner } from "./planner.ts";
import { defineText, useText } from "./text.ts";

const text = defineText({
  en: {
    undo: "Undo",
    added: (code: string) => `Added ${code}`,
    removed: (code: string) => `Removed ${code}`,
    swapped: (code: string) => `Swapped for ${code}`,
    never: (code: string) => `${code} won’t be suggested`,
    cleared: () => "Timetable replaced",
  },
  fr: {
    undo: "Annuler",
    added: (code) => `${code} ajouté`,
    removed: (code) => `${code} retiré`,
    swapped: (code) => `Remplacé par ${code}`,
    never: (code) => `${code} ne sera plus suggéré`,
    cleared: () => "Horaire remplacé",
  },
});

/** Says what just happened, and takes it back if asked. */
export function Toast() {
  const t = useText(text);
  const undo = usePlanner((s) => s.undo);
  const message = useOverlay((s) => s.message);
  useEffect(() => {
    if (!undo && !message) return;
    const timer = setTimeout(
      () => {
        say(null);
        planner.forgetUndo();
      },
      // What cannot be undone only has to be read.
      undo ? 6000 : 4500,
    );
    return () => clearTimeout(timer);
  }, [undo, message]);
  // On the timetable everyone sees the course appear, so it is only read aloud.
  const isSeen =
    useLocation({ select: (at) => at.pathname === "/schedule" }) && undo?.what === "added";
  const change = undo && t[undo.what](undo.course ?? "");
  const words = message ?? (isSeen ? null : change);
  const canUndo = undo !== null && !isSeen;
  const toasts = useMemo(() => (words ? [{ words, canUndo }] : []), [words, canUndo]);
  const shown = useLeaving(toasts, (toast) => toast.words);
  return (
    <>
      <div role="status" className={css.place}>
        {shown.map(({ key, item, leaving }) => (
          <div key={key} className={css.toast} data-leaving={leaving || undefined} inert={leaving}>
            {key}
            {item.canUndo && (
              <button type="button" onClick={() => void planner.undo()}>
                {t.undo}
              </button>
            )}
          </div>
        ))}
      </div>
      <p role="status" className="hidden">
        {isSeen && change}
      </p>
    </>
  );
}
