# Timetables

`packages/engine` is a Rust library with four questions, asked and answered in JSON
(`packages/engine/js/index.ts` has the types):

| Question    | Answer                                                                   |
| ----------- | ------------------------------------------------------------------------ |
| `load`      | Remembers the sections of some courses                                   |
| `arrange`   | The best timetables for a list of courses, and how many there are        |
| `swaps`     | Every other section a course could use, and what else would have to move |
| `additions` | Which of some courses still fit                                          |

## How it finds them

1. `options.rs` lists the ways of taking each course: one section of each type it needs, leaving
   out what the preferences rule out. Sections at the same times count as one, and the best rated
   stands for them.
2. `search.rs` places the courses one by one, the one with the fewest options first, and turns
   back as soon as two classes clash. Classes in different weeks do not clash. It stops after a
   million steps, about 50 ms, and then says that there may be more.
3. `shape.rs` measures each timetable: days off, gaps, first and last class. The priorities are
   compared in the order the person chose them.
4. The best 20 are returned, varied so that the first few are not the same week with another lab.

Five courses usually take well under a millisecond, so this runs again on every change, on the
page's own thread.

When nothing fits, `arrange` says why: courses without sections, courses the preferences rule
out, pairs that always clash, and each preference that would make room if it were dropped.

## Tests

`packages/engine/tests/fuzz.rs` makes up small terms and compares every answer with a solver that
tries all combinations. CI runs 5,000 of them. To run more:

```bash
cd packages/engine && PROPTEST_CASES=100000 cargo test --release --test fuzz
```
