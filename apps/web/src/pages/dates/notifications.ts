/** Notifications sent to this browser when a new term is out. */

import { track } from "../../app/analytics.ts";
import { read, write } from "../../app/storage.ts";
import { proveHuman } from "./turnstile.ts";

/** The old site had the same key and shape, so people who turned it on stay on. */
const KEY = "uoplan-notifications";
type Saved = { status: "subscribed"; subscription: PushSubscriptionJSON } | { status: "denied" };

/**
 * - `unsupported`: this browser cannot
 * - `install`: iPhones and iPads can once the site is on the home screen
 * - `blocked`: the reader said no to the browser's question
 */
export type Status = "on" | "off" | "blocked" | "install" | "unsupported";

const isApple = (): boolean =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function savedSubscription(): PushSubscriptionJSON | undefined {
  try {
    const saved = JSON.parse(read(KEY) ?? "null") as Saved | null;
    return saved?.status === "subscribed" ? saved.subscription : undefined;
  } catch {
    return undefined;
  }
}

export function notificationStatus(): Status {
  if (!("PushManager" in window && "serviceWorker" in navigator)) {
    return isApple() ? "install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  return savedSubscription() ? "on" : "off";
}

async function pushManager(): Promise<PushManager> {
  await navigator.serviceWorker.register("/sw.js");
  return (await navigator.serviceWorker.ready).pushManager;
}

async function send(path: string, body: object): Promise<void> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
}

/** Does nothing if the reader says no to the browser's question. */
export async function turnOn(box: HTMLElement): Promise<void> {
  if ((await Notification.requestPermission()) !== "granted") return;
  const token = await proveHuman(box);
  const manager = await pushManager();
  const subscription = await manager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: VAPID_PUBLIC_KEY,
  });
  await send("/api/subscribe", { ...subscription.toJSON(), "cf-turnstile-response": token });
  const saved: Saved = { status: "subscribed", subscription: subscription.toJSON() };
  write(KEY, JSON.stringify(saved));
  track("notifications_on");
}

export async function turnOff(box: HTMLElement): Promise<void> {
  const token = await proveHuman(box);
  const endpoint = savedSubscription()?.endpoint;
  await send("/api/unsubscribe", { endpoint, "cf-turnstile-response": token });
  const subscription = await (await pushManager()).getSubscription();
  await subscription?.unsubscribe();
  write(KEY, null);
}
