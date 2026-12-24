# CLAUDE.md

uoplan (uoplan.party) helps uOttawa and Carleton students make a timetable and follow their degree.
Read `docs/architecture.md` first: it says what each package is for and what it may use.

Always use `pnpm`, never `npm`.

## Commands

```bash
pnpm dev             # the site on localhost:5173, after building the engine and packing the data
pnpm build           # the site as it is deployed
pnpm test            # all tests; one package: pnpm --filter @uoplan/planner test
pnpm test:e2e        # browser tests of the built site
pnpm test:engine     # Rust tests, including the comparison with a solver that tries everything
pnpm typecheck
pnpm lint            # pnpm lint:fix
pnpm format          # pnpm format:check
pnpm check:arch      # which package may use which, and where schools may be named
pnpm check:unused    # code nobody uses
pnpm check:size      # what a first visit downloads
```

## Rules

- Write plain, short code. Comments say why, not what; a file starts with what it is for when its
  name does not say so.
- Checks are `oxlint`, `oxfmt` and `tsgo`. Suppress a lint rule with
  `// oxlint-disable-next-line <rule> -- <reason>`.
- Every visible text is in English and Canadian French, next to its component, with `defineText`.
- Ask what a school offers (`school.has.grades`), never which school it is. School names and
  addresses go in `packages/data/src/school.ts` only.
- Public addresses must keep working. When a page moves, add the old address to `routes.tsx`.
- `packages/data/src/schema.ts` is the contract between the scraper and the apps. After changing it,
  change `apps/scraper/src/pack` and `packages/engine/src/api.rs` too, and run `pnpm scrape pack`.
- The site must work without the Worker. Never call `/api` for anything but donations and
  notifications.
- Dependencies must be at least 14 days old, without exceptions.
- Commits and pull request titles follow Conventional Commits.
