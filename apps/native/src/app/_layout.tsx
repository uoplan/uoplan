import { clearFilters } from "@site/pages/courses/filters";
import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import bold from "../../assets/fonts/Figtree-700.ttf";
import medium from "../../assets/fonts/Figtree-500.ttf";
import regular from "../../assets/fonts/Figtree-400.ttf";
import semibold from "../../assets/fonts/Figtree-600.ttf";
import { OpenSheet } from "../frame/Overlays";
import { startAnalytics, trackScreen } from "../state/analytics";
import { planner, refresh, useSession } from "../state/planner";
import { useColors, useIsDark } from "../state/theme";

void SplashScreen.preventAutoHideAsync();

/** Pages opened by a link still have the timetable to go back to. */
export const unstable_settings = { initialRouteName: "(tabs)" };

export default function App() {
  const { bg } = useColors();
  const dark = useIsDark();
  const session = useSession();
  const [loaded, failed] = useFonts({
    "Figtree-400": regular,
    "Figtree-500": medium,
    "Figtree-600": semibold,
    "Figtree-700": bold,
  });
  const ready = loaded || failed !== null;

  useEffect(() => {
    void planner.start();
    startAnalytics();
    const opened = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => opened.remove();
  }, []);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  // Terms and levels of one school mean nothing at the other.
  useEffect(clearFilters, [session]);
  useScreenCounts();

  if (!ready) return null;
  return (
    <GestureHandlerRootView key={session} style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: bg } }} />
      <OpenSheet />
    </GestureHandlerRootView>
  );
}

/** Only the kind of screen: "/explore/course", not which one. */
function useScreenCounts(): void {
  const name = usePathname().split("/").slice(0, 3).join("/");
  useEffect(() => trackScreen(name), [name]);
}
