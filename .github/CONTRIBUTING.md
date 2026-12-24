# Contributing

Bug reports, ideas and pull requests are welcome. For a large change, open an issue first, so that
we can agree on it before you do the work. Everyone follows the
[Code of Conduct](./CODE_OF_CONDUCT.md).

## Setting up

You need Node 22.18 or newer, [pnpm](https://pnpm.io), and [Rust](https://rustup.rs) for the timetable engine
(`pnpm dev` installs it if it is missing).

```bash
pnpm install
pnpm dev
```

The first run builds the engine and downloads the course data, so it takes a few minutes.
[docs/architecture.md](../docs/architecture.md) says where everything is.

## Before you open a pull request

```bash
pnpm format && pnpm lint && pnpm typecheck
pnpm check:arch && pnpm check:unused
pnpm test
pnpm test:engine   # if you changed packages/engine
pnpm build && pnpm test:e2e   # if you changed what the site shows or does
```

One test: `pnpm --filter @uoplan/planner exec vitest run src/weeks.test.ts -t "case name"`.

- Add a test for what you fix or add, and change the page in `docs/` that describes it.
- Every visible text needs English and Canadian French, side by side in `defineText`.
- Dependencies must be at least 14 days old. pnpm enforces it.
- The title of the pull request follows [Conventional Commits](https://www.conventionalcommits.org/),
  such as `fix(web): keep the drop spots inside the week`. It becomes the changelog entry.

## Security

Please do not open a public issue for a vulnerability. [SECURITY.md](./SECURITY.md) says how to
report it.

Contributions are licensed under the project's [MIT License](../LICENSE).
