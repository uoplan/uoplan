import { Tabs } from "expo-router/js-tabs";
import { View } from "react-native";
import type { ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Toast } from "../../frame/Overlays";
import { defineText, useText } from "../../state/text";
import { useColors } from "../../state/theme";
import { Icon } from "../../ui/Icon";
import type { IconName } from "../../ui/Icon";
import { font } from "../../ui/Words";

const text = defineText({
  en: { timetable: "Timetable", courses: "Courses", degree: "Degree" },
  fr: { timetable: "Horaire", courses: "Cours", degree: "Diplôme" },
});

const icon =
  (name: IconName) =>
  ({ color }: { color: ColorValue }) => <Icon name={name} size={20} color={color} />;

export default function TabsLayout() {
  const t = useText(text);
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenLayout={({ children }) => (
        <View style={{ flex: 1 }}>
          {children}
          <Toast />
        </View>
      )}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.mute,
        tabBarLabelPosition: "below-icon",
        tabBarLabelStyle: { fontFamily: font(600), fontSize: 13 },
        tabBarStyle: {
          height: 60 + bottom,
          paddingTop: 5,
          backgroundColor: colors.panel,
          borderTopColor: colors.line,
          elevation: 0,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t.timetable, tabBarIcon: icon("calendar") }} />
      <Tabs.Screen name="explore" options={{ title: t.courses, tabBarIcon: icon("book") }} />
      <Tabs.Screen name="degree" options={{ title: t.degree, tabBarIcon: icon("degree") }} />
    </Tabs>
  );
}
