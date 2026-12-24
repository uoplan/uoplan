import { useColorScheme } from "react-native";
import { create } from "zustand";
import { storage } from "./files";

/** `null` follows the device. */
export type Theme = "light" | "dark" | null;

const KEY = "uoplan.theme";
const saved = storage.getItem(KEY);

export const useTheme = create<{ theme: Theme }>(() => ({
  theme: saved === "light" || saved === "dark" ? saved : null,
}));

export function setTheme(theme: Theme): void {
  storage.setItem(KEY, theme ?? "");
  useTheme.setState({ theme });
}

const light = {
  bg: "#f3f5f8",
  panel: "#ffffff",
  ink: "#14181f",
  mute: "#5a6472",
  line: "#e3e7ed",
  field: "#8791a0",
  accent: "#2456e6",
  onAccent: "#ffffff",
  soft: "#e8eeff",
  series1: "#2456e6",
  series2: "#d9600e",
  shade: "rgba(10, 12, 16, 0.55)",
  /** Behind something that is loading. */
  faint: "rgba(90, 100, 114, 0.14)",
};

type Colors = typeof light;

const dark: Colors = {
  bg: "#12151a",
  panel: "#1b1f26",
  ink: "#edf0f4",
  mute: "#a2abb8",
  line: "#2d333d",
  field: "#6b7686",
  accent: "#8fb0ff",
  onAccent: "#0e1a3a",
  soft: "#232e4a",
  series1: "#5b86f5",
  series2: "#d9702b",
  shade: "rgba(10, 12, 16, 0.55)",
  faint: "rgba(162, 171, 184, 0.14)",
};

/** A course's own colours, by the number its plan gives it. */
const COURSES = {
  light: [
    ["#d9e5ff", "#12337f"],
    ["#d5f2e3", "#0c4a2f"],
    ["#ffe3d3", "#74290a"],
    ["#ebddff", "#46208a"],
    ["#ffedb8", "#5c4000"],
    ["#ffd9e6", "#7c1440"],
    ["#c6eeee", "#0b4a50"],
    ["#dde2ea", "#2c384a"],
  ],
  dark: [
    ["#23365f", "#c9daff"],
    ["#1c4534", "#b5f0d0"],
    ["#54331f", "#ffd3b8"],
    ["#3c2e60", "#dfd0ff"],
    ["#4b3e17", "#fbe39b"],
    ["#552a3c", "#ffc9db"],
    ["#17454b", "#b0eef2"],
    ["#343d4c", "#dbe3f0"],
  ],
} as const;

export function useIsDark(): boolean {
  const device = useColorScheme();
  return (useTheme((s) => s.theme) ?? device) === "dark";
}

export const useColors = (): Colors => (useIsDark() ? dark : light);

/** Background and text of a course. */
export function useCourseColors(): (color: number | undefined) => readonly [string, string] {
  const colors = COURSES[useIsDark() ? "dark" : "light"];
  return (color = 0) => colors[color % colors.length];
}
