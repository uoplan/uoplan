/** Public half of the key that signs notifications, from `wrangler.json`. */
declare const VAPID_PUBLIC_KEY: string;

/** Set when the site is built. `.env.example` explains them. */
interface ImportMetaEnv {
  readonly VITE_TURNSTILE_SITE_KEY?: string;
}
