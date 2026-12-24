//! Finds and ranks clash-free timetables.
//!
//! Load the section files of the subjects in play, then ask:
//! * [`Planner::arrange`]: the best timetables for a set of courses;
//! * [`Planner::swaps`]: a course's other sections, and what each would move;
//! * [`Planner::additions`]: which of many courses still fit.
//!
//! Everything is a pure function of its input: the same question always gets the
//! same answer. The hosts pass JSON in and out: browsers and the iOS app through
//! `ffi`, Android through `jni_android`.

pub mod api;
mod ffi;
#[cfg(target_os = "android")]
mod jni_android;
mod options;
mod search;
mod shape;

use api::{
    AddQuery, Addition, Arranged, CourseData, Problem, Rule, Swap, SwapQuery, Timetable, Wishes,
};
use options::{all_choices, choices, Choice, Rules};
use std::collections::{BTreeMap, HashMap};

/// Timetables returned by [`Planner::arrange`].
const SHOWN: usize = 20;

#[derive(Default)]
pub struct Planner {
    courses: HashMap<String, CourseData>,
}

impl Planner {
    pub fn load(&mut self, courses: Vec<CourseData>) {
        self.courses
            .extend(courses.into_iter().map(|c| (c.code.clone(), c)));
    }

    pub fn arrange(&self, wishes: &Wishes) -> Arranged {
        let courses = self.wanted(wishes);
        let rules = Rules::new(wishes);
        let options: Vec<Vec<Choice>> = courses.iter().map(|c| choices(c, &rules)).collect();
        let complete = courses.len() == distinct(&wishes.courses).len();
        if complete && !options.is_empty() && options.iter().all(|o| !o.is_empty()) {
            let found = search::best(&options, &wishes.priorities, SHOWN);
            if found.total > 0 {
                let name = |taken: &Vec<u16>| {
                    timetable(
                        courses
                            .iter()
                            .zip(&options)
                            .zip(taken)
                            .map(|((c, o), &i)| (c.code.as_str(), &o[usize::from(i)])),
                    )
                };
                return Arranged {
                    timetables: found.best.iter().map(name).collect(),
                    total: found.total,
                    more: found.stopped,
                    problem: None,
                };
            }
        }
        let problem =
            (!wishes.courses.is_empty()).then(|| self.explain(wishes, &courses, &options));
        Arranged {
            timetables: Vec::new(),
            total: 0,
            more: false,
            problem,
        }
    }

    fn explain(
        &self,
        wishes: &Wishes,
        courses: &[&CourseData],
        options: &[Vec<Choice>],
    ) -> Problem {
        let missing = distinct(&wishes.courses)
            .into_iter()
            .filter(|c| self.courses.get(*c).is_none_or(|c| c.sections.is_empty()))
            .cloned()
            .collect();
        let empty = |i: &usize| options[*i].is_empty() && !courses[*i].sections.is_empty();
        let ruled_out = (0..courses.len())
            .filter(empty)
            .map(|i| courses[i].code.clone())
            .collect();
        let mut clashes = Vec::new();
        for i in 0..courses.len() {
            for j in i + 1..courses.len() {
                let (a, b) = (&options[i], &options[j]);
                let never = a.iter().all(|x| b.iter().all(|y| x.clashes(y)));
                if !a.is_empty() && !b.is_empty() && never {
                    clashes.push([courses[i].code.clone(), courses[j].code.clone()]);
                }
            }
        }
        let used = |rule: &Rule| match rule {
            Rule::Earliest => wishes.earliest.is_some(),
            Rule::Latest => wishes.latest.is_some(),
            Rule::DaysOff => !wishes.days_off.is_empty(),
            Rule::Blocked => !wishes.blocked.is_empty(),
            Rule::Place => wishes.place.is_some(),
            Rule::IncludeFull => !wishes.include_full,
            Rule::Pins => !wishes.pins.is_empty(),
        };
        let helps = |rule: &Rule| {
            let rules = Rules::without(wishes, *rule);
            let options: Vec<Vec<Choice>> = courses.iter().map(|c| choices(c, &rules)).collect();
            search::any(&options)
        };
        let rules = [
            Rule::Earliest,
            Rule::Latest,
            Rule::DaysOff,
            Rule::Blocked,
            Rule::Place,
            Rule::IncludeFull,
            Rule::Pins,
        ];
        // When the other courses fit already, a missing one is the only problem.
        let fits = search::any(options);
        let drop = rules
            .into_iter()
            .filter(|r| !fits && used(r) && helps(r))
            .collect();
        Problem {
            missing,
            ruled_out,
            clashes,
            drop,
        }
    }

    /// Every other way of taking `query.course`, the ones that move nothing first.
    pub fn swaps(&self, query: &SwapQuery) -> Vec<Swap> {
        let Some(course) = self.courses.get(&query.course) else {
            return Vec::new();
        };
        let mut wishes = query.wishes.clone();
        wishes.pins.remove(&query.course);
        wishes.courses.retain(|c| *c != query.course);
        let rules = Rules::new(&wishes);
        let current = self.placed(&wishes, &query.current);
        let mut swaps: Vec<Swap> = all_choices(course, &rules)
            .iter()
            .filter(|o| query.current.get(&query.course) != Some(&sections(o)))
            .filter_map(|option| {
                let (moves, timetable) = current.add(&query.course, option, true)?;
                Some(Swap {
                    sections: sections(option),
                    moves,
                    timetable,
                })
            })
            .collect();
        swaps.sort_by_key(|s| s.moves.len());
        swaps
    }

    /// The candidates that fit beside the current timetable, in the given order.
    pub fn additions(&self, query: &AddQuery) -> Vec<Addition> {
        let rules = Rules::new(&query.wishes);
        let current = self.placed(&query.wishes, &query.current);
        let fit = |code: &String| {
            let course = self.courses.get(code).filter(|c| !c.sections.is_empty())?;
            let options = choices(course, &rules);
            let mut ways = options.iter().filter_map(|o| current.add(code, o, false));
            let (moves, timetable) = match ways.next() {
                None if query.allow_moves => options
                    .iter()
                    .filter_map(|o| current.add(code, o, true))
                    .min_by_key(|(moves, _)| moves.len())?,
                fits => fits?,
            };
            Some(Addition {
                course: code.clone(),
                moves,
                timetable,
            })
        };
        query
            .candidates
            .iter()
            .filter(|c| !query.current.contains_key(*c))
            .filter_map(fit)
            .take(query.limit.unwrap_or(usize::MAX))
            .collect()
    }

    fn wanted<'a>(&'a self, wishes: &Wishes) -> Vec<&'a CourseData> {
        distinct(&wishes.courses)
            .into_iter()
            .filter_map(|c| self.courses.get(c))
            .collect()
    }

    fn placed<'a>(&'a self, wishes: &Wishes, current: &Timetable) -> Placed<'a> {
        let rules = Rules::new(wishes);
        let courses: Vec<&CourseData> = self
            .wanted(wishes)
            .into_iter()
            .filter(|c| current.contains_key(&c.code))
            .collect();
        let mut now = Vec::new();
        let options = courses
            .iter()
            .map(|c| {
                // Every section, so the current one is found even if another
                // section stands for the same times.
                let list = all_choices(c, &rules);
                now.push(list.iter().position(|o| sections(o) == current[&c.code]));
                list
            })
            .collect();
        Placed {
            courses,
            options,
            now,
        }
    }
}

/// A timetable the student is looking at, with every way each course could move.
struct Placed<'a> {
    courses: Vec<&'a CourseData>,
    options: Vec<Vec<Choice<'a>>>,
    now: Vec<Option<usize>>,
}

impl Placed<'_> {
    /// Fits `option` in. Returns the courses that had to move and the result.
    fn add(&self, code: &str, option: &Choice, moving: bool) -> Option<(Vec<String>, Timetable)> {
        let stays = || {
            let each = self.now.iter().zip(&self.options);
            each.map(|(now, o)| now.filter(|i| !o[*i].clashes(option)))
                .collect::<Option<Vec<_>>>()
        };
        let taken = match stays() {
            Some(taken) => taken,
            None if moving => search::fewest_moves(&self.options, &self.now, option)?,
            None => return None,
        };
        let moved = |i: &usize| self.now[*i] != Some(taken[*i]);
        let moves = (0..taken.len())
            .filter(moved)
            .map(|i| self.courses[i].code.clone())
            .collect();
        let kept = self.courses.iter().zip(&self.options).zip(&taken);
        let all = kept
            .map(|((c, o), &i)| (c.code.as_str(), &o[i]))
            .chain([(code, option)]);
        Some((moves, timetable(all)))
    }
}

fn distinct(codes: &[String]) -> Vec<&String> {
    let mut seen = std::collections::HashSet::new();
    codes.iter().filter(|c| seen.insert(*c)).collect()
}

fn sections(choice: &Choice) -> BTreeMap<String, String> {
    choice
        .sections
        .iter()
        .map(|s| (s.kind.clone(), s.id.clone()))
        .collect()
}

fn timetable<'a>(courses: impl Iterator<Item = (&'a str, &'a Choice<'a>)>) -> Timetable {
    courses
        .map(|(code, choice)| (code.to_owned(), sections(choice)))
        .collect()
}

/// One question in, one answer out, both JSON: what every host calls.
///
/// # Errors
/// When `request` is not valid JSON for `method`, or `method` is unknown.
pub fn call(planner: &mut Planner, method: &str, request: &[u8]) -> Result<Vec<u8>, String> {
    fn read<'a, T: serde::Deserialize<'a>>(bytes: &'a [u8]) -> Result<T, String> {
        serde_json::from_slice(bytes).map_err(|e| e.to_string())
    }
    fn write<T: serde::Serialize>(value: &T) -> Result<Vec<u8>, String> {
        serde_json::to_vec(value).map_err(|e| e.to_string())
    }
    match method {
        "load" => {
            planner.load(read(request)?);
            Ok(Vec::new())
        }
        "arrange" => write(&planner.arrange(&read(request)?)),
        "swaps" => write(&planner.swaps(&read(request)?)),
        "additions" => write(&planner.additions(&read(request)?)),
        _ => Err(format!("unknown method {method}")),
    }
}
