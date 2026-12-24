/** Dialogs that any page can open, and short messages. */

import { createElement } from "react";
import type { ReactNode } from "react";
import { create } from "zustand";
import { animate } from "./motion.ts";

const DIALOGS = {
  save: () => import("../pages/timetable/SaveDialog.tsx"),
  import: () => import("../pages/timetable/ImportDialog.tsx"),
};

export const useOverlay = create<{ overlay: ReactNode; message: string | null }>(() => ({
  overlay: null,
  message: null,
}));

/** Loaded first: `Suspense` would wait for a third of a second before it shows anything. */
export async function openOverlay(name: keyof typeof DIALOGS): Promise<void> {
  const { default: Dialog } = await DIALOGS[name]();
  useOverlay.setState({ overlay: createElement(Dialog, { onClose: closeOverlay }) });
}

export const closeOverlay = (): void => {
  animate("dismiss", () => useOverlay.setState({ overlay: null }));
};

/** Shows a message for a few seconds. */
export const say = (message: string | null): void => useOverlay.setState({ message });
