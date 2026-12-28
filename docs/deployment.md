# Deployment

Cloudflare builds the site from GitHub on every push.

## Cloudflare settings

Under **Settings → Build** of the Worker project:

| Setting                        | Value                |
| ------------------------------ | -------------------- |
| Build command                  | `pnpm build:cf`      |
| Deploy command                 | `pnpm run deploy:cf` |
| Deploy command, other branches | `pnpm run upload:cf` |
| Build cache                    | on                   |

The deploy commands use `apps/web/dist/uoplan/wrangler.json`, which the build writes. The
`wrangler.json` in the root does not say where the files are, so deploying with it fails.

Cloudflare's build cache only keeps the pnpm store, so `packages/engine/build.sh` puts Rust in
there too.

## Limits

Cloudflare accepts 20,000 files of up to 25 MB each. The build fails before that, at 19,000 files.
`pnpm check:size` prints what a first visit downloads and fails when it grows too much.

## The Worker

`run_worker_first` in `wrangler.json` sends everything to the Worker (`apps/worker`), apart from the
static files it lists. A file added to `apps/web/public` should be listed there too.

| Path                                                   | Purpose                                          |
| ------------------------------------------------------ | ------------------------------------------------ |
| Any page                                               | The page, with its own title, tags and text      |
| `/schedule?t=…`, `/carleton/schedule?t=…`              | The same, with the preview tags of its timetable |
| `GET /api/donations`                                   | Donation total and goal                          |
| `POST /api/subscribe`, `/api/unsubscribe`, `/api/send` | [Notifications](./notifications.md)              |
| `GET /api/preview/<code>.png`                          | Picture of a shared timetable, for link previews |
| `/api/share/*`                                         | Old share links: `301` to `/schedule`            |
| `/api/og-image/*`                                      | Old preview images: `301` to `/og-image.png`     |

The Worker only answers the page a visit starts on. Going to another page inside the site loads
static files at most. `apps/web/scripts/pages.ts` writes the texts of all pages to `/pages/*.json`,
about 35 pages in each file, and `apps/worker/src/page.ts` puts the right one in `index.html`. A page
of its own for each would be more files than Cloudflare takes.

Cloudflare's free plan stops at 100,000 Worker requests a day, and pages count towards that.

The Worker also receives mail for `donate@uoplan.party`. It records Interac e-Transfer notices in
the D1 table `donations` and forwards every message to `FORWARD_EMAIL`. The KV namespace
`DONATIONS` caches the total for an hour.

Secrets, set with `wrangler secret put`: `FORWARD_EMAIL`, `NOTIFY_SECRET`,
`TURNSTILE_SECRET_KEY`, `VAPID_PRIVATE_KEY`. For local use, copy `.dev.vars.example` to `.dev.vars`.

## Releases

`release-please` keeps a pull request open with the next version and its changelog. Merging it
releases the enrolment tool when that changed. The mobile app is only ever sent to the stores by
hand: see [Mobile app](./mobile.md).

## Dependencies

pnpm refuses releases younger than 14 days (`minimumReleaseAge` in `pnpm-workspace.yaml`), without
exceptions. Dependabot waits as long before it proposes an update.
