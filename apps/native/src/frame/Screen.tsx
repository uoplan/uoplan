import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "../state/theme";
import { Header } from "./Header";

interface Props {
  /** Opened on top of another screen. */
  back?: boolean;
  children: ReactNode;
}

/** The frame of every screen but the timetable. */
export function Screen({ back, children }: Props) {
  const { bg } = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <Header back={back} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          gap: 14,
          width: "100%",
          maxWidth: 720,
          marginHorizontal: "auto",
          padding: 14,
          // The tabs keep clear of the edge themselves.
          paddingBottom: 24 + (back ? bottom : 0),
        }}
      >
        {children}
      </ScrollView>
    </View>
  );
}
