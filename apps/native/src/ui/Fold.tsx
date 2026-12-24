import type { ReactNode } from "react";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

/** What comes and goes below a row. */
export const Fold = ({ open, children }: { open: boolean; children: ReactNode }) =>
  open && (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(100)}>
      {children}
    </Animated.View>
  );
