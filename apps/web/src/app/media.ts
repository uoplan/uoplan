/** What the styles know from media queries, for the few places where the code has to know it too. */

import { useSyncExternalStore } from "react";

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => matchMedia(query).matches,
  );
}

/** Without a mouse a drag begins with a long press. */
export const hasMouse = globalThis.matchMedia?.("(hover: hover)").matches ?? true;

export const usePhone = (): boolean => useMedia("(max-width: 760px)");
export const useDeviceIsDark = (): boolean => useMedia("(prefers-color-scheme: dark)");
