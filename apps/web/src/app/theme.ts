import { create } from "zustand";
import { read, write } from "./storage.ts";

/** `null` follows the device. */
export type Theme = "light" | "dark" | null;

// index.html reads the same key before the first paint.
const KEY = "uoplan.theme";

const saved = read(KEY);

export const useTheme = create<{ theme: Theme }>(() => ({
  theme: saved === "light" || saved === "dark" ? saved : null,
}));

export function setTheme(theme: Theme): void {
  write(KEY, theme);
  if (theme) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
  useTheme.setState({ theme });
}
