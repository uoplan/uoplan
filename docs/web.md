# Web app

`apps/web/src`:

| Folder       | What is in it                                                            |
| ------------ | ------------------------------------------------------------------------ |
| `routes.tsx` | Every address, including where old ones lead                             |
| `pages/`     | One folder per page, loaded when it is opened                            |
| `app/`       | What pages share: the frame, the plan, loading data, texts, formats      |
| `ui/`        | Buttons, dialogs, charts and other parts that know nothing about courses |

Styles are CSS modules. Colours, sizes and a few shared classes are in `ui/styles.css`; dark mode
only changes the variables there.

## Texts

Each component has its texts beside it, in both languages:

```tsx
const text = defineText({
  en: { left: (n: number) => `${n} credits left` },
  fr: { left: (n) => `Il reste ${n} crédits` },
});

const t = useText(text);
```

A missing or mistyped French text does not compile.

## The plan

`packages/planner` holds the plan and saves it in `localStorage` under `uoplan:<school>`: the
courses of each term, the timetable chosen, the preferences and the degree. The sections themselves
are saved too, so a returning visitor sees their timetable at once. New data is then checked in the
background, and the page says so if a class moved.

Every change goes through a method of `Planner`, which finds a new timetable, saves, and remembers
how to undo it.

## Share links

`/schedule?t=…` holds the school, the term and the section of each class, as readable text
(`packages/exchange/src/share.ts`). Links of the site before the 2026 rewrite lead to an empty
timetable.

A link preview (in a chat or on social media) shows a picture of the timetable: the Worker puts it
in the tags of the page (`apps/worker/src/share.ts`) and draws it (`apps/worker/src/preview`).

## Loading data

`loadData()` fetches one index with the code, title and average of every course, which is enough to
search. Everything else is fetched when something needs it; the table at the top of
`packages/data/src/schema.ts` lists the files. They have a hash in their name and are cached for
good. When a new deploy has replaced a file that an open page asks for, the page loads again, once.

## Analytics

`app/analytics.ts` counts page views and a few actions with PostHog (EU), without cookies,
recordings or automatic capture. It loads only on uoplan.party, and not for visitors who turned
it off under **Privacy**.

## Tests

```bash
pnpm --filter web test
```

```bash
pnpm --filter web build && pnpm test:e2e
```

The second runs the built site in a browser, on a desktop and a phone. It opens every kind of page
in both themes and fails on errors, sideways scrolling and accessibility problems. On a machine
with its own Chromium, set `CHROMIUM_PATH`.
