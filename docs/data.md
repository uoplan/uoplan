# Data

```
school websites ─► apps/scraper ─► `data` branch ─► pnpm data ─► apps/web/public/data ─► browser
                   (daily, GitHub)  (JSON per school)            (small files, not in git)
```

## Working on the site

`pnpm dev` and `pnpm build` get the data ready by themselves:

| Command                    | What it does                                                                  |
| -------------------------- | ----------------------------------------------------------------------------- |
| `pnpm data`                | Downloads the scraped data if there is none, and packs it if anything changed |
| `pnpm data --refresh`      | Downloads the newest scraped data first                                       |
| `DATA_DIR=… pnpm data`     | Packs the data in another folder and downloads nothing                        |
| `pnpm data:fetch`          | Only downloads; `--school=carleton` for one school                            |
| `pnpm scrape pack --out=…` | Packs into another folder, to compare the result of a change                  |

`packages/data/src/schema.ts` describes the packed files. Their names contain a hash of their
content, so browsers can keep them forever. `packages/data/src/generated.ts`, which is not in git
either, names the first file of each school.

## The scraped files

They are in `apps/scraper/data/<school>/`, which `main` ignores: they live on the `data` branch.
Each step writes its own files and runs with `pnpm scrape <step> --school=<school>` (uOttawa if
left out). These commands ask the schools' websites, so run them only when you need to.

| Step               | Writes                              | Source at uOttawa                | Source at Carleton       |
| ------------------ | ----------------------------------- | -------------------------------- | ------------------------ |
| `terms`            | `terms.json`                        | uoCampus class search            | Banner class search      |
| `catalogue`        | `catalogue/*.json`, `indices.json`  | Course catalogue and its archive | Calendar and its archive |
| `schedules`        | `schedules/schedules.<term>.json`   | uoCampus class search            | Banner class search      |
| `disciplines`      | `disciplines.json`                  | Catalogue, both languages        | Calendar                 |
| `dates`            | `important-dates.{en,fr}.json`      | Important dates pages            | Calendar, English only   |
| `ratemyprofessors` | `ratemyprofessors.json`             | RateMyProfessors                 | RateMyProfessors         |
| `feedback`         | `feedback/*.json`                   | S-Reports, needs a sign-in       | not available            |
| `grades`           | `grades.json`                       | Excel files from the registrar   | not available            |
| `professors`       | `professors.json`                   | the files above                  | the files above          |
| `check`            | nothing; fails if data looks broken |                                  |                          |

Order matters: `terms` and `catalogue` come before `schedules`, and `professors` after everything
that names instructors.

Useful options: `--terms=2271,2275`, `--subject=CSI` and `--number=2110` limit `schedules` (with
a subject it writes a smaller file, so do not commit that), and `--force` scrapes archived
catalogue years again. While working on a parser, run once with `--write-cache` and then with
`--use-cache`, which reads the kept pages and leaves the website alone.

### Every day

`daily-scrape.yml` (uOttawa) and `daily-scrape-carleton.yml` run the steps, then `check`, and
`push-data.yml` commits the result to the `data` branch and has Cloudflare build the site. If the
last commit there is a scrape's, it is amended, so that the branch does not grow by hundreds of
megabytes. `check-new-terms.yml` looks for a new uOttawa term every hour, and then scrapes and
[notifies](./notifications.md).

uOttawa's `disciplines`, `feedback`, `grades` and `professors` are not part of the daily run. Run
them by hand and commit the files to the `data` branch.

### Catalogue years

Students follow the rules of the year in which they started, so there is a file per year. A year
begins in September. Archived years never change and are read once; only the current one is read
again every day. `indices.json` lists every course and program there has ever been.

The uOttawa catalogue sometimes answers GitHub with a bot challenge: an empty page. The scraper
does not try to get around it. It keeps the last file and leaves a warning on the workflow run.

### Prerequisites

Prerequisites are sentences. `src/catalogue/prerequisites.ts` turns one into a tree of `course`,
`and_group`, `or_group` and `non_course` conditions; what it cannot read stays as text. Known
sentences and their trees are in the tests beside it, so add one there when you fix a case. A
corequisite counts as a prerequisite.

### Important dates

uOttawa has a page per term and language, linked from an index page; the English and French rows
are paired by position. When a page changes and the step fails, save the new page in
`src/schools/uottawa/dates/__fixtures__/`, reduced to its `<main>`, and work from the test.

### Grades

Put the registrar's Excel files in `apps/scraper/data/uottawa/raw/xlsx/` and run
`pnpm scrape grades`. It makes a CSV file per term in `raw/` and builds `grades.json` from **all**
of them. `raw/` is in no branch: without the older CSV files, the older terms would disappear from
`grades.json`, so check its size before committing it. Professors come from `feedback`, because
the registrar's files do not name them.

### Course surveys

1. `pnpm scrape feedback login` opens a browser to sign in to S-Reports. The session is kept in
   the system's keychain; `feedback whoami` checks it and `feedback logout` removes it.
2. `pnpm scrape feedback` downloads the list of reports of every term and writes the data files.
   With `--stats` it also opens every report for the answers, which takes hours. Pages are kept in
   `apps/scraper/.cache`, so it can be stopped and started again.

## Adding a school

1. Add its facts to `packages/data/src/school.ts`: names, address, and what there is data for.
2. Add a folder in `apps/scraper/src/schools/` whose `index.ts` lists its steps, and add it to
   `schools/index.ts`. The files it writes must have the form of the other schools' files
   (`src/shared/types.ts`, `src/schedules/types.ts`, `src/catalogue/schema.ts`). If its website
   uses the same software as another school's, start from that parser.
3. Save a few real pages in `__fixtures__` and test the parsers with them.
4. Run every step, then `check` and `pnpm data`, and commit the files to the `data` branch.
5. Add a daily workflow like Carleton's.

## Where the code is

| Folder in `apps/scraper/src` | Holds                                                         |
| ---------------------------- | ------------------------------------------------------------- |
| `cli.ts`                     | The steps                                                     |
| `schools/<school>/`          | Everything that knows one school's websites                   |
| `catalogue/`, `schedules/`   | What the schools share: years, prerequisites, rules, meetings |
| `professors/`                | RateMyProfessors, and one list of professors from all sources |
| `pack/`                      | Turns the scraped files into the site's files                 |
| `shared/`                    | Files, options, requests with retries, text                   |
