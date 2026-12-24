import { create } from "zustand";
import { useDeviceIsDark } from "./media.ts";
import { animate } from "./motion.ts";
import { read, write } from "./storage.ts";

/** `null` follows the device. */
export type Theme = "light" | "dark" | null;

// index.html reads the same key before the first paint.
const KEY = "uoplan.theme";

const saved = read(KEY);

export const useTheme = create<{ theme: Theme }>(() => ({
  theme: saved === "light" || saved === "dark" ? saved : null,
}));

/** The new colours spread out from `source`, or else from the middle. */
export function setTheme(theme: Theme, source?: Element): void {
  write(KEY, theme);
  const page = document.documentElement;
  const box = source?.getBoundingClientRect();
  page.style.setProperty("--x", box ? `${box.x + box.width / 2}px` : "50%");
  page.style.setProperty("--y", box ? `${box.y + box.height / 2}px` : "50%");
  animate("theme", () => {
    // Without this, whatever has a transition of its own would change after the rest.
    page.dataset.still = "";
    if (theme) page.dataset.theme = theme;
    else delete page.dataset.theme;
    useTheme.setState({ theme });
    page.getBoundingClientRect();
    delete page.dataset.still;
  });
}

export function useIsDark(): boolean {
  const theme = useTheme((s) => s.theme);
  const device = useDeviceIsDark();
  return theme ? theme === "dark" : device;
}
