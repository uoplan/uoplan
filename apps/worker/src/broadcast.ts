import { createHash, timingSafeEqual } from "node:crypto";
import type { Env } from "./env.js";
import { errorResponse, isNonEmptyString, readJsonObject } from "./http.js";
import { SUBSCRIPTION_PREFIX } from "./subscriptions.js";
import { MAX_PAYLOAD_BYTES, sendPush } from "./webpush.js";
import type { PushSubscription } from "./webpush.js";

/** KV reads at most 100 keys in one call. */
const PAGE_SIZE = 100;

type Counts = { sent: number; failed: number; cleaned: number };
type Outcome = keyof Counts | "gone";

/** `POST /api/send`: sends one notification to every subscriber. */
export async function broadcast(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  if (!isAuthorized(request, env)) return errorResponse(401, "Unauthorized");

  const { title, body, url } = await readJsonObject(request);
  if (!isNonEmptyString(title) || !isNonEmptyString(body) || !isNonEmptyString(url)) {
    return errorResponse(400, "Missing required fields: title, body, url");
  }
  const payload = JSON.stringify({ title, body, url });
  if (Buffer.byteLength(payload) > MAX_PAYLOAD_BYTES) {
    return errorResponse(400, `Notification is over ${MAX_PAYLOAD_BYTES} bytes`);
  }

  const sending = sendToAll(payload, env);
  // Keep sending if the caller hangs up.
  ctx.waitUntil(sending);
  return Response.json(await sending);
}

function isAuthorized(request: Request, env: Env): boolean {
  // Without this check, "Bearer undefined" would pass when the secret is not set.
  if (!env.NOTIFY_SECRET) return false;
  // Hashing gives both sides the same length, which `timingSafeEqual` requires.
  const sha256 = (text: string) => createHash("sha256").update(text).digest();
  const given = request.headers.get("Authorization") ?? "";
  return timingSafeEqual(sha256(given), sha256(`Bearer ${env.NOTIFY_SECRET}`));
}

async function sendToAll(payload: string, env: Env): Promise<Counts> {
  const counts: Counts = { sent: 0, failed: 0, cleaned: 0 };
  let cursor: string | undefined;
  do {
    const page = await env.WEBPUSH_SUBSCRIPTIONS.list({
      prefix: SUBSCRIPTION_PREFIX,
      limit: PAGE_SIZE,
      cursor,
    });
    cursor = page.list_complete ? undefined : page.cursor;
    // KV can return an empty page that is not the last one.
    if (page.keys.length === 0) continue;

    const stored = await env.WEBPUSH_SUBSCRIPTIONS.get(page.keys.map(({ name }) => name));
    const outcomes = await Promise.all(
      Array.from(stored, ([key, value]) => sendToOne(key, value, payload, env)),
    );
    for (const outcome of outcomes) if (outcome !== "gone") counts[outcome]++;
  } while (cursor);
  return counts;
}

/** Never throws, so that one bad subscription cannot stop the others. */
async function sendToOne(
  key: string,
  value: string | null,
  payload: string,
  env: Env,
): Promise<Outcome> {
  // Unsubscribed since the page was listed.
  if (value === null) return "gone";
  try {
    const status = await sendPush(JSON.parse(value) as PushSubscription, payload, env);
    if (status >= 200 && status < 300) return "sent";
    if (status === 404 || status === 410) {
      // The browser dropped this subscription.
      await env.WEBPUSH_SUBSCRIPTIONS.delete(key);
      return "cleaned";
    }
    throw new Error(`Push service responded ${status}`);
  } catch (error) {
    // oxlint-disable-next-line no-console -- Worker logs
    console.error("Failed to notify %s:", key, error);
    return "failed";
  }
}
