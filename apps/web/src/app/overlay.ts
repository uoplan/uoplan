/** Dialogs that any page can open, and short messages. */

import { create } from "zustand";

export type Overlay = { show: "save" } | { show: "import" };

export const useOverlay = create<{ overlay: Overlay | null; message: string | null }>(() => ({
  overlay: null,
  message: null,
}));

export const openOverlay = (overlay: Overlay): void => useOverlay.setState({ overlay });
export const closeOverlay = (): void => useOverlay.setState({ overlay: null });

/** Shows a message for a few seconds. */
export const say = (message: string | null): void => useOverlay.setState({ message });
