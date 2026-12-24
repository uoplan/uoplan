import { useEffect } from "react";
import css from "./Toast.module.css";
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
    const timer = setTimeout(() => {
      say(null);
      planner.forgetUndo();
    }, 6000);
    return () => clearTimeout(timer);
  }, [undo, message]);
  const words = message ?? (undo && t[undo.what](undo.course ?? ""));
  return (
    <div role="status" className={css.place}>
      {words && (
        <div key={words} className={css.toast}>
          {words}
          {!message && (
            <button type="button" onClick={() => void planner.undo()}>
              {t.undo}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
