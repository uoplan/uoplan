# Push notifications

Visitors can ask to be notified when a new term's schedules are on uoplan.

1. The browser creates a push subscription and the web app posts it to the Worker, which stores it in KV.
2. `check-new-terms.yml` runs every hour. When uOttawa lists a new term, it scrapes the term, waits for the deploy, and runs `notify-term.yml`.
3. `notify-term.yml` posts the notification to `/api/send`, and the Worker sends it to every subscriber. The service worker (`apps/web/src/workers/sw.ts`) shows it.

To send a notification by hand, run the **Send term notification** workflow on GitHub.

## API

Every body is JSON. Errors are `{ "error": "…" }`.

| Request                 | Body                                                                 | Success                               |
| ----------------------- | -------------------------------------------------------------------- | ------------------------------------- |
| `POST /api/subscribe`   | `{ endpoint, keys: { p256dh, auth }, "cf-turnstile-response" }`      | `201 { "ok": true }`                  |
| `POST /api/unsubscribe` | `{ endpoint, "cf-turnstile-response" }`                              | `200 { "ok": true }`                  |
| `POST /api/send`        | `{ title, body, url }`, with `Authorization: Bearer <NOTIFY_SECRET>` | `200 { "sent", "failed", "cleaned" }` |

- `endpoint` and `keys` are what `PushSubscription.toJSON()` returns; other fields are ignored.
- `cf-turnstile-response` is a Cloudflare Turnstile token. A token works once.
- Errors: `400` for invalid input or a missing token, `401` for a wrong bearer secret, `403` for a refused token, `503` when Turnstile cannot be reached.
- A notification can be at most 3993 bytes of JSON, the most that push services accept.
- `cleaned` counts subscriptions that were deleted because the push service said they no longer exist (404 or 410). Other failures are logged and the subscription is kept.

## Storage and delivery

- The KV namespace `WEBPUSH_SUBSCRIPTIONS` maps `sub:<SHA-256 of the endpoint, in hex>` to `{"endpoint":"…","keys":{"p256dh":"…","auth":"…"}}`.
- Push services keep a message for 7 days if the device is offline.
- One `/api/send` request sends all the messages, at one subrequest each, so the number of subscribers it can reach is bounded by the subrequest limit of the Cloudflare plan.

The code is in `apps/worker/src`: `subscriptions.ts`, `broadcast.ts` and `webpush.ts` (encryption and signing).

## Configuration

| Name                      | Where                                                                |
| ------------------------- | -------------------------------------------------------------------- |
| `VAPID_PUBLIC_KEY`        | `vars` in `wrangler.json`                                            |
| `VAPID_SUBJECT`           | `vars` in `wrangler.json`; a `mailto:` address for the push services |
| `VAPID_PRIVATE_KEY`       | Worker secret                                                        |
| `TURNSTILE_SECRET_KEY`    | Worker secret                                                        |
| `NOTIFY_SECRET`           | Worker secret, and a GitHub Actions secret with the same value       |
| `VITE_VAPID_PUBLIC_KEY`   | Build variable; must equal `VAPID_PUBLIC_KEY`                        |
| `VITE_TURNSTILE_SITE_KEY` | Build variable; optional                                             |

Set Worker secrets with `wrangler secret put <name>`. For local development, copy `.dev.vars.example` to `.dev.vars`.

Do not change the VAPID keys: every existing subscription is tied to them and would stop working.
