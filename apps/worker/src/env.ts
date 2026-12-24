/** Bindings and vars come from `wrangler.json`; the secrets are set with `wrangler secret put`. */
export interface Env {
  ASSETS: Fetcher;
  WEBPUSH_SUBSCRIPTIONS: KVNamespace;
  DONATIONS: KVNamespace;
  DONATIONS_DB: D1Database;

  VAPID_PUBLIC_KEY: string;
  VAPID_SUBJECT: string;
  DONATION_GOAL_CENTS: string;
  DONATION_CURRENCY: string;
  DONATION_REASON?: string;

  // Secrets
  VAPID_PRIVATE_KEY: string;
  NOTIFY_SECRET: string;
  TURNSTILE_SECRET_KEY: string;
  FORWARD_EMAIL: string;
}
