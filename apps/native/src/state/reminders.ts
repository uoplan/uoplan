/** Notifications the day before an important date. The phone keeps them itself. */

import type { IsoDate } from "@uoplan/data/schema";
import { create } from "zustand";
import { storage } from "./files";
import { schoolTime } from "./schoolTime";

export interface Reminder {
  title: string;
  body: string;
  /** The day it is about. */
  day: IsoDate;
}

const KEY = "uoplan.reminders";
const NINE = 9 * 60;
/** iOS keeps no more than 64. */
const MOST = 60;

export const useReminders = create(() => storage.getItem(KEY) === "on");

function set(on: boolean): void {
  storage.setItem(KEY, on ? "on" : "off");
  useReminders.setState(on, true);
}

/** When each is shown: at 9 the day before. Leaves out what is too late. */
export function reminderTimes(
  reminders: readonly Reminder[],
  now: Date,
): (Reminder & { at: Date })[] {
  return reminders
    .map((reminder) => {
      const before = new Date(Date.parse(reminder.day) - 86_400_000).toISOString().slice(0, 10);
      return { ...reminder, at: schoolTime(before, NINE) };
    })
    .filter(({ at }) => at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MOST);
}

/** Sets them all again, as the dates may have changed. */
export async function schedule(reminders: readonly Reminder[], channel: string): Promise<void> {
  const Notifications = await import("expo-notifications");
  await Notifications.cancelAllScheduledNotificationsAsync();
  const channelId = "dates";
  // Android shows its name in the settings. Elsewhere this does nothing.
  await Notifications.setNotificationChannelAsync(channelId, {
    name: channel,
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  for (const { title, body, at } of reminderTimes(reminders, new Date())) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId },
    });
  }
}

/** Returns false when the student does not allow notifications. */
export async function turnOn(reminders: readonly Reminder[], channel: string): Promise<boolean> {
  const Notifications = await import("expo-notifications");
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  await schedule(reminders, channel);
  set(true);
  return true;
}

export async function turnOff(): Promise<void> {
  const Notifications = await import("expo-notifications");
  await Notifications.cancelAllScheduledNotificationsAsync();
  set(false);
}
