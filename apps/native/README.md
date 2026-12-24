# uoplan for iOS and Android

The phone app: Timetable, Courses and Degree, like the website on a phone. Pages that few
students open (trends, compare, news, privacy) are links to the website.

It is an [Expo](https://docs.expo.dev/versions/v56.0.0/) app.

```bash
pnpm --filter native web        # in a browser, quickest for looking at a screen
pnpm --filter native ios        # needs a Mac
pnpm --filter native android
pnpm --filter native test
```

Set `EXPO_PUBLIC_SITE_URL` to use the data of another copy of the site.

## Where things are

| Folder                  | Holds                                                |
| ----------------------- | ---------------------------------------------------- |
| `src/app`               | routes, with the same addresses as the website       |
| `src/screens`           | the screens and sheets                               |
| `src/ui`                | buttons, cards, charts                               |
| `src/state`             | the plan, data, language, theme, calendar, reminders |
| `src/frame`             | header, menu, what lies over a screen                |
| `modules/uoplan-engine` | runs the Rust engine, as phones have no WebAssembly  |

**Shared with the website.** `@site/…` is `apps/web/src/…`. The app uses its `.ts` files that
do not draw anything: dates and numbers as words, course filters, degree progress. Where
`src/state` has a file of the same name as one in `apps/web/src/app`, the app's own is used
(`site-files.js`).

**Data.** The app holds no data. It asks the site for `latest/<school>.json`, which names
the newest index, downloads what a screen needs, and keeps it to work without a connection.

**Engine.** Build it once before running on a phone: `pnpm build:engine-native-ffi` for iOS,
`pnpm build:engine-native-ffi-android` for Android. EAS does this itself.
