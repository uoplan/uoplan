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

const isDark = (theme: Theme): boolean =>
  theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;

/** Chosen last. The page follows once its splash is over. */
let chosen: Theme = useTheme.getState().theme;

function apply(theme: Theme): void {
  const page = document.documentElement;
  // Without this, whatever has a transition of its own would change after the rest.
  page.dataset.still = "";
  if (theme) page.dataset.theme = theme;
  else delete page.dataset.theme;
  useTheme.setState({ theme });
  page.getBoundingClientRect();
  delete page.dataset.still;
}

interface Splash {
  x: number;
  y: number;
  start?: number;
}

/** Those on their way, each of which turns the colours around once more. */
let splashes: Splash[] | undefined;
const SPLASH = 650;

/** The new colours spread out from `source`, or else from the middle. */
export function setTheme(theme: Theme, source?: Element): void {
  write(KEY, theme);
  const isSame = isDark(theme) === isDark(chosen);
  chosen = theme;
  if (isSame && !splashes) {
    apply(theme);
    return;
  }
  if (isSame) return;
  const box = source?.getBoundingClientRect();
  const splash = box
    ? { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    : { x: innerWidth / 2, y: innerHeight / 2 };
  if (splashes) {
    splashes.push(splash);
    return;
  }
  const transition = animate("theme", () => apply(theme));
  if (!transition) return;
  splashes = [splash];
  transition.ready.then(
    () => spread(transition),
    () => {},
  );
  void transition.finished.finally(() => {
    splashes = undefined;
    if (useTheme.getState().theme !== chosen) apply(chosen);
  });
}

export const toggleTheme = (source: Element): void =>
  setTheme(isDark(chosen) ? "light" : "dark", source);

/**
 * Over the picture of the old page lies the new one, seen through the circles: inside
 * one circle it is the new page, inside two the old one again, and so on.
 */
function spread(transition: ViewTransition): void {
  const path = (now: number) => {
    const circles = (splashes ?? []).map((splash) => {
      splash.start ??= now;
      const { x, y } = splash;
      const t = Math.min(1, Math.max(0, now - splash.start) / SPLASH);
      const farthest = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const r = Math.ceil(farthest * t * t * (3 - 2 * t));
      return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    });
    return { clipPath: Array<string>(2).fill(`path(evenodd, "${circles.join("")}")`) };
  };
  const effect = new KeyframeEffect(document.documentElement, path(performance.now()), {
    duration: 1,
    fill: "both",
    pseudoElement: "::view-transition-new(root)",
  });
  // Paused, it holds the transition open for as long as there are splashes.
  new Animation(effect).pause();
  const draw = (now: number) => {
    const last = splashes?.at(-1);
    if (!last) return;
    if (last.start !== undefined && now - last.start >= SPLASH) {
      if (useTheme.getState().theme !== chosen) apply(chosen);
      transition.skipTransition();
      return;
    }
    effect.setKeyframes(path(now));
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

// Meanwhile the page is a picture, whose buttons have to be found by their place.
globalThis.addEventListener?.(
  "click",
  (event) => {
    if (!splashes || event.target !== document.documentElement) return;
    const button = [
      ...document.querySelectorAll<HTMLElement>(
        "button[data-theme-button], [data-theme-button] button",
      ),
    ].find((b) => {
      const { left, right, top, bottom } = b.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      return x >= left && x <= right && y >= top && y <= bottom;
    });
    if (!button) return;
    event.stopImmediatePropagation();
    button.click();
  },
  { capture: true },
);

export function useIsDark(): boolean {
  const theme = useTheme((s) => s.theme);
  const device = useDeviceIsDark();
  return theme ? theme === "dark" : device;
}
