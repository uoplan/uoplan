/**
 * Counts which screens are used, without what the student planned. Only in the
 * published app, and not at all for people who opted out.
 */

import type * as PostHogModule from "posthog-react-native";
import { create } from "zustand";
import { storage } from "./files";

type Event =
  | "timetable_shared"
  | "timetable_exported"
  | "degree_set"
  | "transcript_imported"
  | "notifications_on";

const OPTED_OUT = "uoplan:analytics-opt-out";
let posthog: PostHogModule.PostHog | undefined;

// Earlier versions of the app kept `{ "optedOut": true }` under the same name.
export const useCounted = create(() => !/1|true/.test(storage.getItem(OPTED_OUT) ?? ""));

export function setCounted(on: boolean): void {
  storage.setItem(OPTED_OUT, on ? "0" : "1");
  useCounted.setState(on, true);
  if (on) startAnalytics();
  void (on ? posthog?.optIn() : posthog?.optOut());
}

export function startAnalytics(): void {
  if (__DEV__ || posthog || !useCounted.getState()) return;
  const { PostHog } = require("posthog-react-native") as typeof PostHogModule;
  // This key can only send events, so it is not a secret.
  posthog = new PostHog("phc_BA34aHevue4iKEFtPauesTGycdNmxUJNCr4NhDJHFdYi", {
    host: "https://t.uoplan.party",
  });
}

export const track = (event: Event): void => posthog?.capture(event);

export const trackScreen = (name: string): void => void posthog?.screen(name);
