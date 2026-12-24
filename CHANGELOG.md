# Changelog

## [1.0.0-beta.45](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.44...uoplan-monorepo-v1.0.0-beta.45) (2026-12-24)


### ⚠ BREAKING CHANGES

* **worker:** serve only donations and notifications
* rewrite the timetable engine and the site's data files

### Features

* add the course, compare, degree, program, dates and about pages ([1acf953](https://github.com/uoplan/uoplan/commit/1acf95375720af2954c1868fa815fc85fc7e87e6))
* add the degree package, what is left to do for a program ([842ff6d](https://github.com/uoplan/uoplan/commit/842ff6ded7c44e60ca5f26a4c5a27628a403cac3))
* collect passed courses, move courses and turn on notifications in the page ([b78bdc7](https://github.com/uoplan/uoplan/commit/b78bdc78be4800260eff147cfdc486a273a1d692))
* draw the timetable on the home page and say in one line why nothing fits ([2bd92e6](https://github.com/uoplan/uoplan/commit/2bd92e6be8f157f0a7710c3455a6a9a4defb5640))
* **native:** bring the phone app to the design of the site ([e902d0f](https://github.com/uoplan/uoplan/commit/e902d0f4a2f1eaeb7b91417eeb79a31a64381842))
* open courses in the list, unfold a chosen degree and redesign the plain pages ([bc32f68](https://github.com/uoplan/uoplan/commit/bc32f68593f86fbe54e63dc5287c3772c379830a))
* rank introductions to a subject first in course search ([0e00b69](https://github.com/uoplan/uoplan/commit/0e00b69b93091d7c7f510cf32688cb810c74047e))
* read every class detail from both schools, and add the planner package ([8a44619](https://github.com/uoplan/uoplan/commit/8a44619b82a9d1b29670f3f83d95fa7f2ad5e978))
* rebuild the web app around the timetable ([7d58fee](https://github.com/uoplan/uoplan/commit/7d58fee199d75120ab5b1648cf087721a114479e))
* redraw the import, save and course dialogs, and stay still for the keyboard ([eb33f0d](https://github.com/uoplan/uoplan/commit/eb33f0da8e172f2e84caec8fb8e98b066ab5b2a2))
* redraw the term cards and what a degree still needs ([1859c59](https://github.com/uoplan/uoplan/commit/1859c59f2ace33584656b69111411314599b933a))
* rewrite the timetable engine and the site's data files ([cad161a](https://github.com/uoplan/uoplan/commit/cad161aa9de9ef33d5d96a118e3736166d5682a1))
* say why no timetable fits and the fewest changes that help ([0b4d65e](https://github.com/uoplan/uoplan/commit/0b4d65e8aa3bc0b6d23755b4933a0d32a42a5957))
* **scraper:** read Carleton prerequisites with a grammar of their own, and what a course precludes ([6ccc400](https://github.com/uoplan/uoplan/commit/6ccc400750b124385ebc787e7b7e4eac2cdbc3f5))
* set the degree on its page, open courses beside the week, and redraw empty and failed states ([23c325e](https://github.com/uoplan/uoplan/commit/23c325e83550bd249c590417748fbeed6b1b8e33))
* show a course in its own colour, with its other times a tap away ([99ed8cb](https://github.com/uoplan/uoplan/commit/99ed8cbfca33475be5c8952be8de33d8f7636ec2))
* show what the school says about a section ([1492393](https://github.com/uoplan/uoplan/commit/1492393a3100db2155bc66861b78500f9f80009f))
* **web:** calmer swaps, folds that keep the page still, and one layout for requirements ([9f1328c](https://github.com/uoplan/uoplan/commit/9f1328c4653a9dfdf05c06498b6c422b76c871a5))
* **web:** give the timetable its own address and animate what changes ([72c1cf4](https://github.com/uoplan/uoplan/commit/72c1cf4dfee9506ab1c646486d0e46c9b0d1b5f8))
* **web:** put the months above the weeks and simplify the import window ([2492ee3](https://github.com/uoplan/uoplan/commit/2492ee32e496a32f028cec0762b228f20db4e5a3))
* **web:** simpler course, professor, subject and program pages, and roomier term cards ([a25e562](https://github.com/uoplan/uoplan/commit/a25e56200869162973c3d91276936488e9585a1c))


### Bug Fixes

* check all school data against its source and correct how it is read ([903e6a2](https://github.com/uoplan/uoplan/commit/903e6a21b6eb4105cf411428bffb898149bab728))
* keep cards apart from the page under the pointer ([b11ff92](https://github.com/uoplan/uoplan/commit/b11ff92c0a71c6fb5663642663e1c4470678ada2))
* keep filters from crashing the course search and smooth the last jumps ([e9abbe6](https://github.com/uoplan/uoplan/commit/e9abbe6f27d02b2ec65448ab7fd39a06f1911bf8))
* let the theme turn back midway, soften the search outline and stop clipping the side ([1d9175d](https://github.com/uoplan/uoplan/commit/1d9175da1aa2612658b93c2fd3a7224a72f61642))
* read programs as their catalogue pages lay them out ([f3a37d1](https://github.com/uoplan/uoplan/commit/f3a37d1e82e9709582538cab2753147b25d2d3be))
* read the requirements of programs completely, at both schools ([e5d2dd9](https://github.com/uoplan/uoplan/commit/e5d2dd92328776200a5013e119c5c27f038919f2))
* **scraper:** correct prerequisites, program rows and names from the catalogue audit ([0601aa4](https://github.com/uoplan/uoplan/commit/0601aa414bf71ff7539c82f1799bff29809da272))
* **scraper:** keep section notes, alternate weeks and faculty breaks, and merge fewer names wrongly ([717533c](https://github.com/uoplan/uoplan/commit/717533cfcb41ddab179e1ae198dd4b5760009e9b))
* **scraper:** read every kind of prerequisite, and which may be taken in the same term ([b2e892a](https://github.com/uoplan/uoplan/commit/b2e892a205aff24e537cdc6b497cb68658025fbb))
* **scraper:** read uOttawa prerequisites as they are written ([8ddd993](https://github.com/uoplan/uoplan/commit/8ddd99398522dfda2393468d374388e5fe4e43e5))
* show make-up days, narrow labs and failed loads properly ([9511c94](https://github.com/uoplan/uoplan/commit/9511c94c7316a9ff7a647e1aeccc5768e7ef33ec))
* smooth out transitions and hovers on every page ([fecf106](https://github.com/uoplan/uoplan/commit/fecf1064d61588c1e0486ffdfc90fd3a528aedb9))
* tidy Carleton's requirement titles and lone notices ([cb7aadb](https://github.com/uoplan/uoplan/commit/cb7aadb10d6e3ad4a4245b12de845ced6172a2af))
* **web:** course codes fit a phone's week, and newer pictures in the README ([2a6748e](https://github.com/uoplan/uoplan/commit/2a6748e3e6d6fc55a078150c7d8376f3d4f85ef5))
* **web:** keep the page still when a scrollbar comes, and tap through a search ([a476e88](https://github.com/uoplan/uoplan/commit/a476e88960827c01f9a23801f52c8b569809a8ea))
* **web:** places kept when going back, whole-row hover, small empty terms and clearer lists ([130cf01](https://github.com/uoplan/uoplan/commit/130cf010b464b4b705df6c129aa7f2b979e8458f))
* **web:** read French transcripts, find a subject by name, and show courses in the reader's language ([8e5ae9d](https://github.com/uoplan/uoplan/commit/8e5ae9ded0de8d299dd9b95cc2fdcac3e4a6353b))
* **web:** run the top bar to the edge of pages that fit the window ([01aa5f2](https://github.com/uoplan/uoplan/commit/01aa5f2ebff986c7eeb9b828dc0eab7b65c06450))
* **web:** the timetable fits low windows again ([6a69d3a](https://github.com/uoplan/uoplan/commit/6a69d3a5ae544e366970c15b9ea94cf57a61e4ff))
* **web:** type errors in the requirement rows ([c867dfc](https://github.com/uoplan/uoplan/commit/c867dfcff35fb412aecb286194da583443bfd88e))
* **web:** what a play-through of the timetable and degree found ([04f7a62](https://github.com/uoplan/uoplan/commit/04f7a62ace011ae9452e02f08cc9ddcb6846788c))


### Performance Improvements

* **engine:** compare classes once, and test every setting against a solver that tries everything ([3591a30](https://github.com/uoplan/uoplan/commit/3591a30e476c294b4e8b98bd6413bc6c1fff57c4))


### Code Refactoring

* **worker:** serve only donations and notifications ([807b1c7](https://github.com/uoplan/uoplan/commit/807b1c752b188be4b0f2f3ee8b1e781e5276155f))

## [1.0.0-beta.44](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.43...uoplan-monorepo-v1.0.0-beta.44) (2026-12-02)

- Fixed which courses you are eligible for, which swaps are offered, and some Explore results.
- Suggested courses now respect prerequisites, and timetables are more varied.
- When a section has no grades of its own, the calendar says that it shows the whole course's grades.
- Important dates load properly for every term.
- Added a short survey to tell us what you think.

## [1.0.0-beta.43](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.42...uoplan-monorepo-v1.0.0-beta.43) (2026-09-08)

- Import your official schedule from uoZone.
- The back button goes to the page you expect.

## [1.0.0-beta.42](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.41...uoplan-monorepo-v1.0.0-beta.42) (2026-08-11)

- Carleton University is here, alongside uOttawa.
- Browse courses by faculty in Explore.

## [1.0.0-beta.41](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.40...uoplan-monorepo-v1.0.0-beta.41) (2026-07-15)

- Important dates and deadlines have their own page.
- Course pages show descriptions and a graph of prerequisites.
- Search finds courses by words in their descriptions.
- Filter courses by how they are taught, such as online or in person.
- In the degree planner, open a term's calendar without leaving the page, and download several terms at once.
- Courses planned for earlier terms count as completed in later ones.
- Explore includes courses that are only in the catalogue.
- Pages load less at the start.

## [1.0.0-beta.40](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.39...uoplan-monorepo-v1.0.0-beta.40) (2026-07-04)

- Added a degree planner (beta) that lays out your terms as a graph.
- Added pages about what uoplan does and how it compares to other tools.
- The iOS app is on the App Store.
- One setting now covers how many courses you want this semester, and you can choose zero electives.
- The May to August term is called Summer in Trends.

## [1.0.0-beta.39](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.38...uoplan-monorepo-v1.0.0-beta.39) (2026-06-28)

- Charts in the app show values when you tap or drag.
- Fixed a black screen on iOS, and a freeze when skipping the setup.
- The app and the site now match your courses to requirements in the same way.

## [1.0.0-beta.38](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.37...uoplan-monorepo-v1.0.0-beta.38) (2026-06-28)

- Start the setup over with a reset button in the app.
- The app only builds timetables while you are looking at them.

## [1.0.0-beta.37](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.36...uoplan-monorepo-v1.0.0-beta.37) (2026-06-27)

- Compare courses side by side.
- Put what matters most to you in order, and timetables follow it.
- Errors now explain in more detail why no timetable was found.
- Added anonymous usage statistics.
- Fixed several bugs on phones.

## [1.0.0-beta.36](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.35...uoplan-monorepo-v1.0.0-beta.36) (2026-06-21)

- Move between weeks in the app, and keep asking for more timetables.
- The app has the same timetable options as the site.
- Professor ratings are now a preference, so they no longer rule sections out.
- White text on green buttons is easier to read.

## [1.0.0-beta.35](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.34...uoplan-monorepo-v1.0.0-beta.35) (2026-06-20)

- When a professor is not announced yet, see why we predict who it will be.
- Explore shows the average grade instead of the most common one.
- Added a privacy policy and terms of use.
- Courses you chose now come before an honours project.
- Courses without class times can be part of a timetable.
- Improved the app on phones and tablets.

## [1.0.0-beta.34](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.33...uoplan-monorepo-v1.0.0-beta.34) (2026-06-15)

- First version of the iOS and Android app.
- Browse faculties in Explore.
- Courses without grades or a schedule are listed too.

## [1.0.0-beta.33](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.32...uoplan-monorepo-v1.0.0-beta.33) (2026-06-13)

- Collect courses in a basket from anywhere on the site.
- Filter the course and professor pages in Explore.
- Grade charts show how many students dropped the course.
- Ratings look the same everywhere.
- Data files are smaller, so pages load faster.

## [1.0.0-beta.32](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.31...uoplan-monorepo-v1.0.0-beta.32) (2026-06-10)

- Added a way to donate, and a page that says why.
- The Gee-Gees theme is open to everyone.
- Professors with several spellings of their name are now one person.
- Better charts for course survey results.

## [1.0.0-beta.31](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.30...uoplan-monorepo-v1.0.0-beta.31) (2026-06-09)

- See when a course is taught, right in Explore.
- When no professor is assigned yet, see who is likely to teach.
- Grades are matched to the right professor more often.
- Trends are grouped into categories.
- Better support for screen readers and keyboards.
- Pages open faster.

## [1.0.0-beta.30](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.29...uoplan-monorepo-v1.0.0-beta.30) (2026-06-07)

- Timetables are built by a new, much faster engine.
- See what students answered in course surveys, then sort and filter by it.
- Filter Explore by subject and term.
- Swaps only offer sections that fit your timetable.
- If no new timetable is found, you keep the one you had.
- Changing an option stops the search in progress and starts again.
- Courses without class times are listed beside the calendar.
- Shared timetables open right away.

## [1.0.0-beta.29](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.28...uoplan-monorepo-v1.0.0-beta.29) (2026-06-03)

- Choose which requirements get a place in your timetable first.
- Point at a class to see its details.
- French immersion (FLS) courses can be taken more than once.

## [1.0.0-beta.28](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.27...uoplan-monorepo-v1.0.0-beta.28) (2026-06-01)

- Browse programs in Explore, and go there straight from Trends.
- Explore finds courses by their other codes.
- The calendar tells you when your options have changed since the timetable was built.
- Professors without a rating no longer show a 0.
- Trends works on phones.

## [1.0.0-beta.27](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.26...uoplan-monorepo-v1.0.0-beta.27) (2026-06-01)

- Added keyboard shortcuts.
- Filter the courses in Trends by program.
- Requirements are simpler to read.

## [1.0.0-beta.26](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.25...uoplan-monorepo-v1.0.0-beta.26) (2026-05-31)

- Added Trends: how grades change over the years.
- Block times you want to keep free.
- Clear all timetable options with one button.
- A softer look.

## [1.0.0-beta.25](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.24...uoplan-monorepo-v1.0.0-beta.25) (2026-05-31)

- The timetable and Explore are out of beta.
- More program requirements are read correctly.
- Clearer messages when no timetable is found.
- Explore is faster.

## [1.0.0-beta.24](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.23...uoplan-monorepo-v1.0.0-beta.24) (2026-05-29)

- Added a light theme.
- Everything about your timetable is now on one page.
- The page no longer freezes while a timetable is being built.

## [1.0.0-beta.23](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.22...uoplan-monorepo-v1.0.0-beta.23) (2026-05-27)

- Links to a timetable show a picture of it.
- A shared timetable always opens as it was sent.

## [1.0.0-beta.22](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.21...uoplan-monorepo-v1.0.0-beta.22) (2026-05-25)

- Swapping a course is easier, and your swaps are saved.
- The calendar shows when it has saved.
- Fixed several bugs on phones.

## [1.0.0-beta.21](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.20...uoplan-monorepo-v1.0.0-beta.21) (2026-05-25)

- English and French versions of a course both count as its prerequisite.
- Hover over a requirement to read all of it.
- Shared links are shorter.

## [1.0.0-beta.20](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.19...uoplan-monorepo-v1.0.0-beta.20) (2026-05-23)

- Explore shows the current schedule of each course.

## [1.0.0-beta.19](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.18...uoplan-monorepo-v1.0.0-beta.19) (2026-05-23)

- Import a timetable from uEnroll.
- Sort courses in Explore without filtering first.
- Better on phones.

## [1.0.0-beta.18](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.17...uoplan-monorepo-v1.0.0-beta.18) (2026-05-21)

- See a preview of each week beside the calendar.
- Explore remembers where you were.
- Fewer steps to a timetable.

## [1.0.0-beta.17](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.16...uoplan-monorepo-v1.0.0-beta.17) (2026-05-20)

- Enrol from your terminal with the new `uoplan` command.
- Explore has filters and a simpler page.

## [1.0.0-beta.16](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.15...uoplan-monorepo-v1.0.0-beta.16) (2026-05-19)

- Never suggest a course again by blocking it.
- Download your calendar from the quick planner.
- See the share of A+ and passing grades for each professor.
- Search in Explore gives better results, and covers subjects.
- uoplan says when there are no more timetables to show.
- Subjects are translated into French.
- Fixed timetables getting stuck when you asked for many quickly.

## [1.0.0-beta.15](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.14...uoplan-monorepo-v1.0.0-beta.15) (2026-05-18)

- A new calendar, made for uoplan.
- See every different week of a timetable, starting with the busiest.
- Change the language from any page.
- Classes taught by several professors, or on different dates, are shown correctly.

## [1.0.0-beta.14](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.13...uoplan-monorepo-v1.0.0-beta.14) (2026-05-17)

- Smoother animation when a timetable is built.

## [1.0.0-beta.13](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.12...uoplan-monorepo-v1.0.0-beta.13) (2026-05-17)

- Professor pages group what they teach by course.
- Course pages show when each professor taught.
- Click any course code or professor in Explore to open it.

## [1.0.0-beta.12](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.11...uoplan-monorepo-v1.0.0-beta.12) (2026-05-17)

- Added a home page.
- Explore works better on phones.

## [1.0.0-beta.11](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.10...uoplan-monorepo-v1.0.0-beta.11) (2026-05-16)

- On phones, calendar options are in a drawer at the bottom.

## [1.0.0-beta.10](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.9...uoplan-monorepo-v1.0.0-beta.10) (2026-05-16)

- The list of terms follows the university's class search.
- The back button works between pages.

## [1.0.0-beta.9](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.8...uoplan-monorepo-v1.0.0-beta.9) (2026-05-16)

- Unlock a course you had locked in your timetable.
- Clearer search results in Explore.

## [1.0.0-beta.8](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.7...uoplan-monorepo-v1.0.0-beta.8) (2026-05-16)

- Added Explore, to look up courses and professors.
- Added graduate programs.
- Added a first graph of courses.
- Added this changelog to the site.
- The next term is chosen for you.

## [1.0.0-beta.7](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.6...uoplan-monorepo-v1.0.0-beta.7) (2026-05-15)

- Added French immersion streams.
- Asking for easy courses has more effect.

## [1.0.0-beta.6](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.5...uoplan-monorepo-v1.0.0-beta.6) (2026-05-04)

- Keep a course you swapped in when you make more timetables.
- Classes are easier to read in the calendar, also on phones.

## [1.0.0-beta.5](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.4...uoplan-monorepo-v1.0.0-beta.5) (2026-05-01)

- See the grades students got in past years.
- Ask for easier courses in your timetable.
- Course codes with five digits work.
- Courses with several groups of sections work.

## [1.0.0-beta.4](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.3...uoplan-monorepo-v1.0.0-beta.4) (2026-04-30)

- Get a notification when a new term is published.
- Install uoplan on your phone or computer like an app.

## [1.0.0-beta.3](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.2...uoplan-monorepo-v1.0.0-beta.3) (2026-04-27)

- Courses no longer appear twice in basic mode.

## [1.0.0-beta.2](https://github.com/uoplan/uoplan/compare/uoplan-monorepo-v1.0.0-beta.1...uoplan-monorepo-v1.0.0-beta.2) (2026-04-23)

- Sharing a finished timetable works better.
- More kinds of prerequisites are understood.

## [1.0.0-beta.1](https://github.com/uoplan/uoplan/tree/uoplan-monorepo-v1.0.0-beta.1) (2026-04-11)

- The first beta.
- Build a timetable without conflicts from the courses your program requires.
- Upload your transcript to fill in your program, minor and completed courses.
- Basic mode makes a timetable without choosing a program.
- Swap courses, limit breaks, and filter by online or in person.
- See RateMyProfessors ratings.
- Share a timetable with a link, or download it for your calendar.
- Use it in English or French, on a computer or a phone.
- Programs and courses from past years are included, with minors and transfer credits.
