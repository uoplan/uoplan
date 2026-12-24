import { createHash } from "node:crypto";
import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { call, createTestEnv } from "./testEnv.js";

const subscription = {
  endpoint: "https://push.example/send/1",
  keys: {
    p256dh:
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    auth: "BTBZMqHH6r4Tts7J_aSIgg",
  },
};
const token = { "cf-turnstile-response": "good-token" };
const storageKey = `sub:${createHash("sha256").update(subscription.endpoint).digest("hex")}`;

const siteverify = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

beforeEach(() => {
  siteverify.mockReset().mockImplementation(async () => Response.json({ success: true }));
  vi.stubGlobal("fetch", siteverify);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/subscribe", () => {
  it("stores only the needed fields under the hash of the endpoint", async () => {
    const { env, subscriptions } = createTestEnv();
    const body = { ...subscription, ...token, expirationTime: null };
    const response = await call(env, "POST", "/api/subscribe", body);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect([...subscriptions]).toEqual([[storageKey, JSON.stringify(subscription)]]);
  });

  it.each([
    ["no body", undefined],
    ["broken JSON", "{"],
    ["null", "null"],
    ["an array", "[]"],
    ["no keys", { endpoint: subscription.endpoint }],
    ["null keys", { ...subscription, keys: null }],
    ["an endpoint that is not text", { ...subscription, endpoint: 5 }],
    ["an endpoint that is not a URL", { ...subscription, endpoint: "push" }],
    ["an http endpoint", { ...subscription, endpoint: "http://push.example/1" }],
    ["a huge endpoint", { ...subscription, endpoint: `https://x.example/${"a".repeat(5000)}` }],
    ["a short auth", { ...subscription, keys: { ...subscription.keys, auth: "abc" } }],
    ["a padded auth", { ...subscription, keys: { ...subscription.keys, auth: "!".repeat(99) } }],
    [
      "a key that is not on the curve",
      { ...subscription, keys: { ...subscription.keys, p256dh: `BA${"A".repeat(85)}` } },
    ],
  ])("rejects %s", async (_name, body) => {
    const { env, subscriptions } = createTestEnv();
    const sent = typeof body === "object" ? { ...body, ...token } : body;
    const response = await call(env, "POST", "/api/subscribe", sent);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid subscription" });
    expect(siteverify).not.toHaveBeenCalled();
    expect(subscriptions.size).toBe(0);
  });
});

describe("POST /api/unsubscribe", () => {
  it("deletes the subscription", async () => {
    const { env, subscriptions } = createTestEnv();
    subscriptions.set(storageKey, JSON.stringify(subscription));
    const body = { endpoint: subscription.endpoint, ...token };
    const response = await call(env, "POST", "/api/unsubscribe", body);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(subscriptions.size).toBe(0);
  });

  it.each([undefined, "{", {}, { endpoint: 1 }])("rejects %j", async (body) => {
    const response = await call(createTestEnv().env, "POST", "/api/unsubscribe", body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Missing endpoint" });
  });
});

describe.each(["/api/subscribe", "/api/unsubscribe"])("Turnstile on %s", (path) => {
  async function expectDenied(body: object, status: number, error: string) {
    const { env, kv } = createTestEnv();
    const response = await call(env, "POST", path, { ...subscription, ...body });
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
    expect(kv.subscriptions.put).not.toHaveBeenCalled();
    expect(kv.subscriptions.delete).not.toHaveBeenCalled();
  }

  it("requires a token", () => expectDenied({}, 400, "Missing Turnstile token"));
  it("requires the token to be text", () =>
    expectDenied({ "cf-turnstile-response": ["x"] }, 400, "Missing Turnstile token"));

  it("rejects a refused token", async () => {
    siteverify.mockResolvedValue(Response.json({ success: false }));
    await expectDenied(token, 403, "Turnstile verification failed");
  });

  it("answers 503 when Turnstile is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    siteverify.mockRejectedValue(new Error("offline"));
    await expectDenied(token, 503, "Turnstile unavailable");
    siteverify.mockResolvedValue(new Response("<html>", { status: 502 }));
    await expectDenied(token, 503, "Turnstile unavailable");
  });

  it("sends the secret, token and visitor address", async () => {
    const headers = { "CF-Connecting-IP": "203.0.113.7" };
    await call(createTestEnv().env, "POST", path, { ...subscription, ...token }, headers);
    expect((siteverify.mock.calls[0][1].body as URLSearchParams).toString()).toBe(
      "secret=turnstile-secret&response=good-token&remoteip=203.0.113.7",
    );
  });

  it("never answers with a server error, whatever the body", async () => {
    const text = fc.string({ unit: "binary" });
    const nearlyValid = fc.record(
      {
        endpoint: fc.oneof(fc.constant(subscription.endpoint), fc.webUrl(), text, fc.jsonValue()),
        keys: fc.oneof(
          fc.constant(subscription.keys),
          fc.record({ p256dh: text, auth: text }),
          fc.jsonValue(),
        ),
        "cf-turnstile-response": fc.oneof(fc.constant("\ud800"), text, fc.jsonValue()),
      },
      { requiredKeys: [] },
    );
    const { env } = createTestEnv();
    await fc.assert(
      fc.asyncProperty(fc.oneof(text, fc.jsonValue(), nearlyValid), async (body) => {
        const response = await call(env, "POST", path, body);
        expect(response.status).toBeLessThan(500);
      }),
      { numRuns: 500 },
    );
  });
});
