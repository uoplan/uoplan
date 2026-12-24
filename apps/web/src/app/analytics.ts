/**
 * Visit counts, without what the student planned. They load after the page is
 * ready, only on the real site, and not at all for people who opted out.
 */

import type { PostHog } from "posthog-js";
import { read, write } from "./storage.ts";

type Event =
  | "timetable_shared"
  | "timetable_exported"
  | "timetable_imported"
  | "degree_set"
  | "transcript_imported"
  | "notifications_on";

const OPTED_OUT = "uoplan:analytics-opt-out";
const waiting: Event[] = [];
let posthog: PostHog | undefined;

export const countsVisits = (): boolean => read(OPTED_OUT) !== "1";

export function setCountsVisits(on: boolean): void {
  write(OPTED_OUT, on ? "0" : "1");
  if (on) posthog?.opt_in_capturing();
  else posthog?.opt_out_capturing();
}

export function track(event: Event): void {
  if (posthog) posthog.capture(event);
  else waiting.push(event);
}

export function startAnalytics(): void {
  if (location.hostname !== "uoplan.party" || !countsVisits()) return;
  const load = async () => {
    const { default: client } = await import("posthog-js");
    // This key can only send events, so it is not a secret.
    posthog = client.init("phc_BA34aHevue4iKEFtPauesTGycdNmxUJNCr4NhDJHFdYi", {
      api_host: "https://t.uoplan.party",
      ui_host: "https://eu.posthog.com",
      autocapture: false,
      disable_session_recording: true,
      disable_surveys: true,
      capture_pageview: "history_change",
      before_send: (event) => {
        // Addresses can hold a shared timetable or a search.
        for (const key of Object.keys(event?.properties ?? {})) {
          const value: unknown = event?.properties[key];
          if (typeof value === "string" && value.startsWith("http")) {
            event!.properties[key] = value.split(/[?#]/)[0];
          }
        }
        return event;
      },
    });
    for (const event of waiting.splice(0)) track(event);
  };
  setTimeout(() => {
    load().catch(() => {
      // Blocked by the browser. Nothing depends on it.
    });
  }, 3000);
}
