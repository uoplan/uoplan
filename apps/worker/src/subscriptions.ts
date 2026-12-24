import type { Env } from "./env.js";
import { errorResponse, isNonEmptyString, readJsonObject } from "./http.js";
import { importSubscriberKey } from "./webpush.js";
import type { PushSubscription } from "./webpush.js";

/** Every subscription is stored as JSON under this prefix plus the SHA-256 of its endpoint. */
export const SUBSCRIPTION_PREFIX = "sub:";

const MAX_ENDPOINT_LENGTH = 4096;

export async function subscribe(request: Request, env: Env): Promise<Response> {
  const body = await readJsonObject(request);
  const subscription = await parseSubscription(body);
  if (!subscription) return errorResponse(400, "Invalid subscription");

  const denied = await checkTurnstile(request, body, env);
  if (denied) return denied;

  await env.WEBPUSH_SUBSCRIPTIONS.put(
    await subscriptionKey(subscription.endpoint),
    JSON.stringify(subscription),
  );
  return Response.json({ ok: true }, { status: 201 });
}

export async function unsubscribe(request: Request, env: Env): Promise<Response> {
  const body = await readJsonObject(request);
  if (!isNonEmptyString(body.endpoint)) return errorResponse(400, "Missing endpoint");

  const denied = await checkTurnstile(request, body, env);
  if (denied) return denied;

  await env.WEBPUSH_SUBSCRIPTIONS.delete(await subscriptionKey(body.endpoint));
  return Response.json({ ok: true });
}

async function subscriptionKey(endpoint: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return SUBSCRIPTION_PREFIX + Buffer.from(hash).toString("hex");
}

/** Keeps only the fields we need, and only if a message could be sent with them. */
async function parseSubscription(body: Record<string, unknown>): Promise<PushSubscription | null> {
  const { endpoint } = body;
  const { p256dh, auth } = (body.keys ?? {}) as Record<string, unknown>;
  if (!isNonEmptyString(endpoint) || !isNonEmptyString(p256dh) || !isNonEmptyString(auth)) {
    return null;
  }
  if (endpoint.length > MAX_ENDPOINT_LENGTH || !isHttpsUrl(endpoint)) return null;
  // `Buffer` skips characters that are not base64, so also bound the text itself.
  if (p256dh.length > 100 || auth.length > 30) return null;
  if (Buffer.from(auth, "base64url").length !== 16) return null;
  try {
    await importSubscriberKey(p256dh);
  } catch {
    return null;
  }
  return { endpoint, keys: { p256dh, auth } };
}

function isHttpsUrl(text: string): boolean {
  return URL.canParse(text) && new URL(text).protocol === "https:";
}

/** Returns the error response, or `null` when Cloudflare confirms the token. */
async function checkTurnstile(
  request: Request,
  body: Record<string, unknown>,
  env: Env,
): Promise<Response | null> {
  const token = body["cf-turnstile-response"];
  if (!isNonEmptyString(token)) return errorResponse(400, "Missing Turnstile token");

  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) form.set("remoteip", ip);

  let success: boolean;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    ({ success } = await response.json<{ success: boolean }>());
  } catch (error) {
    // oxlint-disable-next-line no-console -- Worker logs
    console.error("Turnstile is unreachable:", error);
    return errorResponse(503, "Turnstile unavailable");
  }
  return success === true ? null : errorResponse(403, "Turnstile verification failed");
}
