## uoplan

[![Latest term in data](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fuoplan%2Fuoplan%2Fmain%2Fapps%2Fscraper%2Fdata%2Fuottawa%2Fterms.json&query=%24.terms%5B-1%3A%5D.name&label=data&color=2ea44f)](apps/scraper/data/uottawa/terms.json)

[uoplan.party](https://uoplan.party) is a course planner for University of Ottawa students. Tell it your program and what you've already taken, and it works out which requirements are left and builds weekly timetables without conflicts. Carleton University is supported too, without grade data.

What you can do with it:

- Choose your program and see the requirements you still need. Upload your transcript to fill in completed courses.
- Generate timetables, then adjust them: block off times you can't make, rank what matters to you (fewer days, no mornings, better-rated professors), or swap one course for another.
- Look up any course or professor: grade distributions, student course evaluations, RateMyProfessors ratings and prerequisites.
- Browse how grades have changed over the years across the university.
- Share a timetable with a link, add it to your calendar app, or bring in a schedule from uoZone or uEnroll.
- Use it in English or French, on the web or in the iOS and Android apps.

### Working on it

You need [Node 24](https://nodejs.org), [pnpm](https://pnpm.io) and [Rust](https://rustup.rs).

```bash
pnpm install
```

```bash
pnpm dev
```

The [documentation](docs/README.md) starts with how the parts fit together.

### Privacy

Your courses, transcript and timetable stay on your device. uoplan counts page views and a few actions anonymously, without cookies or recordings, and you can turn that off.

### Acknowledgements

- [uo.zone / uo.grades.zone](https://github.com/alexander-azizi-martin/uo.zone) — inspiration for the explore page.
- [uschedule.me](https://github.com/uScheduleMe/uSchedule) — inspiration for the schedule planner.

### Grade data

Historical grade data in this repository (for example `apps/scraper/data/uottawa/grades.json` and data derived from it) was obtained through an access to information request under Ontario's _Freedom of Information and Protection of Privacy Act_.

The grade data is licensed under [CC BY 4.0 with required attribution](./DATA_LICENSE.md): anyone using it must credit uoplan and the University of Ottawa. Other datasets (catalogue, schedules, ratings, feedback) come from third parties and are not covered by that license.
