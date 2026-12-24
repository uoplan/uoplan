import type { Env } from "./env.js";

/** The D1 `donations` table is the truth; KV only caches its sum. */
const TOTAL_KEY = "total_cents";
/** The cached sum expires so that a missed update corrects itself. */
const TOTAL_TTL_SECONDS = 60 * 60;

/** `GET /api/donations`: progress towards the donation goal. */
export async function getDonations(_request: Request, env: Env): Promise<Response> {
  const reason = env.DONATION_REASON?.trim();
  const summary = {
    goalCents: Number.parseInt(env.DONATION_GOAL_CENTS, 10) || 0,
    totalCents: await getTotalCents(env),
    currency: env.DONATION_CURRENCY,
    updatedAt: new Date().toISOString(),
    ...(reason ? { reason } : {}),
  };
  return Response.json(summary, { headers: { "Cache-Control": "public, max-age=60" } });
}

async function getTotalCents(env: Env): Promise<number> {
  const cached = await env.DONATIONS.get(TOTAL_KEY);
  return cached && /^\d+$/.test(cached) ? Number(cached) : refreshTotalCents(env);
}

/** Sums the donations again and caches the result. */
export async function refreshTotalCents(env: Env): Promise<number> {
  const row = await env.DONATIONS_DB.prepare(
    "SELECT COALESCE(SUM(amount_cents), 0) AS total FROM donations",
  ).first<{ total: number }>();
  const total = row?.total ?? 0;
  try {
    await env.DONATIONS.put(TOTAL_KEY, String(total), { expirationTtl: TOTAL_TTL_SECONDS });
  } catch (error) {
    // oxlint-disable-next-line no-console -- Worker logs
    console.error("Failed to cache the donation total:", error);
  }
  return total;
}
