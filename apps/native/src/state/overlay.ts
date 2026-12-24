/** The sheet that is open, and short messages. */

import type { ReactElement } from "react";
import { create } from "zustand";

export const useOverlay = create<{ sheet: ReactElement | null; message: string | null }>(() => ({
  sheet: null,
  message: null,
}));

/** `openSheet(<Preferences />)`. It takes the place of one that is open. */
export const openSheet = (sheet: ReactElement): void => useOverlay.setState({ sheet });
export const closeSheet = (): void => useOverlay.setState({ sheet: null });

/** Shows a message for a few seconds. */
export const say = (message: string | null): void => useOverlay.setState({ message });
