import { createDecipheriv, createECDH, hkdfSync, webcrypto } from "node:crypto";
import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "./index.js";
import { call, createTestContext, createTestEnv } from "./testEnv.js";

const notification = { title: "Fall 2026", body: "Schedules are in", url: "https://uoplan.party" };
const authorized = { Authorization: "Bearer notify-secret" };

const browser = createECDH("prime256v1");
const browserPublic = browser.generateKeys();
const authSecret = Buffer.alloc(16, 7);

function stored(name: string): string {
  const keys = {
    p256dh: browserPublic.toString("base64url"),
    auth: authSecret.toString("base64url"),
  };
  return JSON.stringify({ endpoint: `https://push.example/${name}`, keys });
}

/** What a browser does with a message (RFC 8291). */
function decrypt(message: Buffer): string {
  const salt = message.subarray(0, 16);
  const senderPublic = message.subarray(21, 86);
  const secret = browser.computeSecret(senderPublic);
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), browserPublic, senderPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", secret, authSecret, info, 32));
  const derive = (label: string, length: number) =>
    Buffer.from(hkdfSync("sha256", ikm, salt, `Content-Encoding: ${label}\0`, length));
  const decipher = createDecipheriv("aes-128-gcm", derive("aes128gcm", 16), derive("nonce", 12));
  decipher.setAuthTag(message.subarray(-16));
  const text = Buffer.concat([decipher.update(message.subarray(86, -16)), decipher.final()]);
  expect(text.at(-1)).toBe(2);
  return text.subarray(0, -1).toString();
}

const pushService = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

beforeEach(() => {
  pushService.mockReset().mockImplementation(async () => new Response("ok", { status: 201 }));
  vi.stubGlobal("fetch", pushService);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/send", () => {
  it("sends a message that the browser can decrypt, signed with the VAPID key", async () => {
    const { env, subscriptions } = createTestEnv();
    subscriptions.set("sub:1", stored("1"));
    const response = await call(env, "POST", "/api/send", notification, authorized);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: 1, failed: 0, cleaned: 0 });

    const [url, init] = pushService.mock.calls[0];
    expect(url).toBe("https://push.example/1");
    const headers = init.headers as Record<string, string>;
    expect(headers).toMatchObject({ "Content-Encoding": "aes128gcm", TTL: "604800" });
    expect(decrypt(init.body as Buffer)).toBe(JSON.stringify(notification));

    const [, jwt, publicKey] = /^vapid t=(.+),k=(.+)$/.exec(headers.Authorization) ?? [];
    expect(publicKey).toBe(env.VAPID_PUBLIC_KEY);
    const [header, claims, signature] = jwt.split(".");
    expect(JSON.parse(Buffer.from(claims, "base64url").toString())).toMatchObject({
      aud: "https://push.example",
      sub: "mailto:admin@example.com",
    });
    const ecdsa = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" };
    const raw = Buffer.from(publicKey, "base64url");
    const key = await webcrypto.subtle.importKey("raw", raw, ecdsa, false, ["verify"]);
    const signed = Buffer.from(`${header}.${claims}`);
    expect(
      await webcrypto.subtle.verify(ecdsa, key, Buffer.from(signature, "base64url"), signed),
    ).toBe(true);
  });

  it("reaches every page, removes dropped subscriptions and survives bad ones", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { env, subscriptions, kv } = createTestEnv({ pageSize: 2 });
    for (const name of ["a", "b", "gone", "missing", "busy", "offline", "z"]) {
      subscriptions.set(`sub:${name}`, stored(name));
    }
    subscriptions.set("sub:broken", "{");
    subscriptions.set("sub:null", "null");
    subscriptions.set("sub:badkey", '{"endpoint":"https://push.example/x","keys":{}}');
    subscriptions.set("other", stored("other"));
    const statuses: Record<string, number> = { gone: 410, missing: 404, busy: 503 };
    pushService.mockImplementation(async (url) => {
      const name = url.split("/").at(-1) ?? "";
      if (name === "offline") throw new TypeError("network");
      return new Response("body", { status: statuses[name] ?? 201 });
    });

    const response = await call(env, "POST", "/api/send", notification, authorized);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sent: 3, failed: 5, cleaned: 2 });
    expect(kv.subscriptions.list).toHaveBeenCalledTimes(5);
    expect(subscriptions.has("sub:gone")).toBe(false);
    expect(subscriptions.has("sub:missing")).toBe(false);
    // Failures may be temporary, so those subscriptions stay.
    expect(subscriptions.size).toBe(9);
  });

  it("skips a subscription that is deleted meanwhile", async () => {
    const { env, subscriptions, kv } = createTestEnv();
    subscriptions.set("sub:1", stored("1"));
    kv.subscriptions.get.mockResolvedValue(new Map([["sub:1", null]]));
    const response = await call(env, "POST", "/api/send", notification, authorized);
    expect(await response.json()).toEqual({ sent: 0, failed: 0, cleaned: 0 });
  });

  it("reports zeros without subscribers", async () => {
    const response = await call(createTestEnv().env, "POST", "/api/send", notification, authorized);
    expect(await response.json()).toEqual({ sent: 0, failed: 0, cleaned: 0 });
  });

  it("keeps sending if the caller hangs up", async () => {
    const ctx = createTestContext();
    const request = new Request("https://uoplan.party/api/send", {
      method: "POST",
      headers: authorized,
      body: JSON.stringify(notification),
    });
    await worker.fetch(request, createTestEnv().env, ctx);
    expect(ctx.waitUntil).toHaveBeenCalledOnce();
  });

  it.each([undefined, "", "notify-secret", "Bearer wrong", "Bearer notify-secret2"])(
    "rejects the authorization %j",
    async (authorization) => {
      const { env, kv } = createTestEnv();
      const headers: Record<string, string> = authorization ? { Authorization: authorization } : {};
      const response = await call(env, "POST", "/api/send", notification, headers);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Unauthorized" });
      expect(kv.subscriptions.list).not.toHaveBeenCalled();
    },
  );

  it.each([
    [undefined, "Bearer undefined"],
    ["", "Bearer "],
  ])("rejects everyone when the secret is %j", async (secret, Authorization) => {
    const { env } = createTestEnv();
    env.NOTIFY_SECRET = secret as string;
    const response = await call(env, "POST", "/api/send", notification, { Authorization });
    expect(response.status).toBe(401);
  });

  it.each([undefined, "{", [], { title: "a", body: "b" }, { ...notification, title: 1 }])(
    "rejects the notification %j",
    async (body) => {
      const response = await call(createTestEnv().env, "POST", "/api/send", body, authorized);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "Missing required fields: title, body, url" });
    },
  );

  it("accepts the largest message push services take, and nothing larger", async () => {
    const { env, subscriptions } = createTestEnv();
    subscriptions.set("sub:1", stored("1"));
    const room = 3993 - JSON.stringify({ ...notification, body: "" }).length;
    const send = (length: number) =>
      call(env, "POST", "/api/send", { ...notification, body: "x".repeat(length) }, authorized);
    expect((await send(room)).status).toBe(200);
    expect((pushService.mock.calls[0][1].body as Buffer).length).toBe(4096);
    expect((await send(room + 1)).status).toBe(400);
  });

  it("never answers with a server error, whatever the body or stored data", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const text = fc.string({ unit: "binary" });
    const body = fc.oneof(text, fc.jsonValue(), fc.record({ title: text, body: text, url: text }));
    await fc.assert(
      fc.asyncProperty(body, fc.array(fc.oneof(text, fc.json())), async (sent, values) => {
        const { env, subscriptions } = createTestEnv({ pageSize: 3 });
        for (const [index, value] of values.entries()) subscriptions.set(`sub:${index}`, value);
        const response = await call(env, "POST", "/api/send", sent, authorized);
        expect(response.status).toBeLessThan(500);
      }),
    );
  });
});
