# Architecture

All of the work is done in the browser: it downloads the course data it needs, finds timetables
with a small engine, and saves the plan on the device. A Cloudflare Worker answers the first page
of a visit, so that its title and text are in the HTML, and takes care of donations and
notifications. Everything after that first page is static files.

```
school websites ─► apps/scraper ─► `data` branch ─► packed files ─► browser
                                                                      │
                               packages/data  reads the packed files ◄┘
                               packages/planner  the plan ─► packages/engine  finds timetables
                               packages/degree  what is left to do
                               packages/exchange  imports, exports and share links
```

| Part                | What it does                                                              | May use                       |
| ------------------- | ------------------------------------------------------------------------- | ----------------------------- |
| `packages/data`     | The format of the packed files, reading them, search, facts about schools | nothing                       |
| `packages/engine`   | Finds and ranks timetables. Rust; WASM on the web, native in the app      | nothing                       |
| `packages/planner`  | The plan and everything a person can do to it                             | `data`, `engine`              |
| `packages/degree`   | Which requirements are met, and which courses help                        | `data`                        |
| `packages/exchange` | Calendar files, transcripts, uoZone, uEnroll, share links                 | `data`                        |
| `apps/web`          | The site                                                                  | all packages                  |
| `apps/native`       | The iOS and Android app                                                   | all packages                  |
| `apps/scraper`      | Collects the data and packs it                                            | `data`                        |
| `apps/worker`       | First pages, donations, notifications, previews of shared timetables      | `data`, `exchange`, `planner` |
| `apps/cli`          | Enrols you from a terminal. Rust, released on its own                     | nothing                       |

`pnpm check:arch` enforces the last column.

## Two schools

Everything that differs between uOttawa and Carleton is in `packages/data/src/school.ts`: names,
addresses, credits per course and which features there is data for. Code asks for a feature
(`school.has.grades`), never for a particular school. `pnpm check:arch` rejects school names
elsewhere.

uOttawa's pages have no prefix and Carleton's start with `/carleton`. Switching school loads the
page again, so the app only ever deals with one.
