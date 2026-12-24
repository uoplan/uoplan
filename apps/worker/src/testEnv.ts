/** In-memory stand-ins for the worker's bindings, used by the tests only. */
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { vi } from "vitest";
import type { Env } from "./env.js";
import worker from "./index.js";

const MIGRATION = `${import.meta.dirname}/../migrations/0001_donations.sql`;

function fakeKv(data: Map<string, string>, pageSize: number) {
  return {
    get: vi.fn(async (key: string | string[]) =>
      Array.isArray(key)
        ? new Map(key.map((name) => [name, data.get(name) ?? null]))
        : (data.get(key) ?? null),
    ),
    put: vi.fn(async (key: string, value: string, _options?: object) => void data.set(key, value)),
    delete: vi.fn(async (key: string) => void data.delete(key)),
    list: vi.fn(async ({ prefix, cursor = "" }: { prefix: string; cursor?: string }) => {
      const names = [...data.keys()].filter((name) => name.startsWith(prefix) && name > cursor);
      const page = names.toSorted().slice(0, pageSize);
      const keys = page.map((name) => ({ name }));
      return page.length < names.length
        ? { keys, list_complete: false, cursor: page.at(-1) }
        : { keys, list_complete: true };
    }),
  };
}

function fakeD1(database: DatabaseSync) {
  return {
    prepare: (sql: string) => {
      const statement = database.prepare(sql);
      const query = (values: (string | number | null)[]) => ({
        first: async () => statement.get(...values) ?? null,
        run: async () => statement.run(...values),
      });
      return { ...query([]), bind: (...values: (string | number | null)[]) => query(values) };
    },
  };
}

export function createTestEnv({ pageSize = 100 } = {}) {
  const subscriptions = new Map<string, string>();
  const totals = new Map<string, string>();
  const database = new DatabaseSync(":memory:");
  database.exec(readFileSync(MIGRATION, "utf8"));
  const kv = { subscriptions: fakeKv(subscriptions, pageSize), totals: fakeKv(totals, pageSize) };
  const env = {
    ASSETS: { fetch: vi.fn(async () => new Response("page")) },
    WEBPUSH_SUBSCRIPTIONS: kv.subscriptions,
    DONATIONS: kv.totals,
    DONATIONS_DB: fakeD1(database),
    // A throwaway key pair (RFC 8291, appendix A).
    VAPID_PUBLIC_KEY:
      "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
    VAPID_PRIVATE_KEY: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
    VAPID_SUBJECT: "mailto:admin@example.com",
    TURNSTILE_SECRET_KEY: "turnstile-secret",
    NOTIFY_SECRET: "notify-secret",
    DONATION_GOAL_CENTS: "100000",
    DONATION_CURRENCY: "CAD",
    DONATION_REASON: "Hosting",
    FORWARD_EMAIL: "owner@example.com",
  } as unknown as Env;
  return { env, kv, subscriptions, totals, database };
}

export function createTestContext() {
  return { waitUntil: vi.fn(), passThroughOnException: vi.fn() } as unknown as ExecutionContext;
}

/** Sends a request through the whole worker. A string body goes out as it is. */
export function call(
  env: Env,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const request = new Request(`https://uoplan.party${path}`, { method, headers, body: text });
  return worker.fetch(request, env, createTestContext());
}
