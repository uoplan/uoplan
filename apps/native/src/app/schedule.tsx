import { Redirect, useLocalSearchParams } from "expo-router";
import { SharedTimetable } from "../screens/timetable/SharedTimetable";

/** Links to a shared timetable. */
export default function Schedule() {
  const { t } = useLocalSearchParams<{ t?: string }>();
  return t ? <SharedTimetable code={t} /> : <Redirect href="/" />;
}
