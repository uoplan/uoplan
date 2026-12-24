import fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { call, createTestEnv } from "./testEnv.js";

afterEach(() => vi.restoreAllMocks());

describe("routing", () => {
  it.each([
    ["/api/share/abc_-123?p=xyz", "https://uoplan.party/schedule"],
    ["/api/share/", "https://uoplan.party/schedule"],
    ["/api/og-image/abc?p=xyz", "https://uoplan.party/og-image.png"],
  ])("moves %s permanently", async (path, target) => {
    const response = await call(createTestEnv().env, "GET", path);
    expect(response.status).toBe(301);
    expect(response.headers.get("Location")).toBe(target);
  });

  it("leaves everything outside /api/ to the static assets", async () => {
    const { env } = createTestEnv();
    const response = await call(env, "GET", "/courses/CSI2110");
    expect(await response.text()).toBe("page");
    expect(env.ASSETS.fetch).toHaveBeenCalledOnce();
  });

  it.each(["/api/", "/api/nope", "/api/send/", "/api/shared", "/api/__proto__"])(
    "answers 404 for %s",
    async (path) => {
      const response = await call(createTestEnv().env, "GET", path);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "Not found" });
    },
  );

  it.each([
    ["GET", "/api/subscribe", "POST"],
    ["DELETE", "/api/unsubscribe", "POST"],
    ["GET", "/api/send", "POST"],
    ["POST", "/api/donations", "GET, HEAD"],
  ])("answers 405 for %s %s", async (method, path, allow) => {
    const response = await call(createTestEnv().env, method, path);
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe(allow);
  });

  it("answers any path and method without a server error", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("GET", "POST", "PUT", "OPTIONS"),
        fc.webPath(),
        async (method, path) => {
          const response = await call(createTestEnv().env, method, `/api${path}`);
          expect(response.status).toBeLessThan(500);
        },
      ),
    );
  });
});

describe("GET /api/donations", () => {
  it("returns the cached total", async () => {
    const { env, totals } = createTestEnv();
    totals.set("total_cents", "2500");
    const response = await call(env, "GET", "/api/donations");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(await response.json()).toEqual({
      goalCents: 100000,
      totalCents: 2500,
      currency: "CAD",
      reason: "Hosting",
      updatedAt: expect.any(String),
    });
  });

  it.each([undefined, "", "12abc", "NaN"])("sums D1 again when KV has %j", async (cached) => {
    const { env, totals, database } = createTestEnv();
    if (cached !== undefined) totals.set("total_cents", cached);
    database.exec("INSERT INTO donations (amount_cents, message_id) VALUES (700, 'a'), (50, 'b')");
    const response = await call(env, "GET", "/api/donations");
    expect(await response.json()).toMatchObject({ totalCents: 750 });
    expect(totals.get("total_cents")).toBe("750");
  });

  it("still answers when the total cannot be cached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { env, kv } = createTestEnv();
    kv.totals.put.mockRejectedValue(new Error("KV is down"));
    expect((await call(env, "GET", "/api/donations")).status).toBe(200);
  });

  it("omits a blank reason", async () => {
    const { env } = createTestEnv();
    env.DONATION_REASON = "  ";
    const response = await call(env, "GET", "/api/donations");
    expect(await response.json()).not.toHaveProperty("reason");
  });

  it("answers with a JSON 500 when storage is down", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { env, kv } = createTestEnv();
    kv.totals.get.mockRejectedValue(new Error("secret detail"));
    const response = await call(env, "GET", "/api/donations");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Internal error" });
    expect(log).toHaveBeenCalledOnce();
  });
});
