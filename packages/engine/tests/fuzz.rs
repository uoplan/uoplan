//! Checks the engine against a slow, obviously correct solver on random terms, with every
//! setting a student can choose. `PROPTEST_CASES=100000 cargo test --release --test fuzz` for
//! a longer run.

use proptest::prelude::*;
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet};
use uoplan_engine::api::{
    Addition, Arranged, CourseData, Rule, SectionData, Status, Swap, Timetable,
};
use uoplan_engine::{call, Planner};

const RULES: [&str; 7] = [
    "earliest",
    "latest",
    "daysOff",
    "blocked",
    "place",
    "includeFull",
    "pins",
];

#[derive(Debug, Clone)]
struct Term {
    courses: Vec<Value>,
    wishes: Value,
}

fn meeting() -> impl Strategy<Value = Value> {
    let weeks = prop_oneof![
        3 => Just(0xFFFu32),
        1 => Just(0x555),
        1 => Just(0xAAA),
        1 => Just(0x3F),
        1 => 1..0xFFFu32
    ];
    let day = prop_oneof![8 => 0..5u32, 1 => 5..7u32];
    (day, 0..5u32, 1..3u32, weeks, 0..4u32).prop_map(|(day, slot, len, weeks, online)| {
        let start = 540 + slot * 90;
        json!([day, start, start + len * 80, weeks, u32::from(online == 0)])
    })
}

fn section(kind: &'static str) -> impl Strategy<Value = Value> {
    (
        prop::collection::vec(meeting(), 0..3),
        prop::collection::vec(1..3u32, 0..2),
        prop_oneof![
            4 => Just(None),
            1 => Just(Some("full")),
            1 => Just(Some("waitlist")),
            1 => Just(Some("closed"))
        ],
        any::<bool>(),
        prop::option::of(1..6u32),
        prop::option::of(1..6u32),
    )
        .prop_map(move |(meetings, groups, status, online, rating, grade)| {
            json!({
                "type": kind, "meetings": meetings, "groups": groups, "status": status,
                "online": online, "rating": rating, "grade": grade,
            })
        })
}

fn course() -> impl Strategy<Value = Vec<Value>> {
    (
        prop::collection::vec(section("LEC"), 1..4),
        prop::collection::vec(section("LAB"), 0..4),
        prop_oneof![3 => Just(Vec::new()), 1 => prop::collection::vec(section("TUT"), 1..3)],
    )
        .prop_map(|(lectures, labs, tutorials)| {
            let mut all = [lectures, labs, tutorials].concat();
            for (i, s) in all.iter_mut().enumerate() {
                s["id"] = json!(format!("S{i}"));
            }
            all
        })
}

fn wishes() -> impl Strategy<Value = Value> {
    let priorities = Just(vec!["daysOff", "goodBreaks", "professors", "grades"])
        .prop_shuffle()
        .prop_flat_map(|all| (0..=all.len()).prop_map(move |n| all[..n].to_vec()));
    let block = (0..7u32, 54..90u32, 1..12u32).prop_map(
        |(day, start, len)| json!({ "day": day, "start": start * 10, "end": (start + len) * 10 }),
    );
    (
        prop::option::weighted(0.3, 54..80u32),
        prop::option::weighted(0.3, 70..110u32),
        prop::collection::vec(0..7u32, 0..3),
        prop::collection::vec(block, 0..3),
        prop::option::weighted(0.3, prop_oneof![Just("campus"), Just("online")]),
        any::<bool>(),
        priorities,
    )
        .prop_map(
            |(earliest, latest, days_off, blocked, place, full, priorities)| {
                json!({
                    "earliest": earliest.map(|t| t * 10), "latest": latest.map(|t| t * 10),
                    "daysOff": days_off, "blocked": blocked, "place": place, "includeFull": full,
                    "priorities": priorities, "pins": {},
                })
            },
        )
}

fn term() -> impl Strategy<Value = Term> {
    let pins = prop::collection::vec((0..5usize, 0..7usize), 0..3);
    (
        prop::collection::vec(course(), 1..5),
        wishes(),
        pins,
        0..10u32,
    )
        .prop_map(|(courses, mut wishes, pins, missing)| {
            let mut codes: Vec<String> = (0..courses.len()).map(|i| format!("C{i}")).collect();
            for (c, s) in pins {
                if let Some(section) = courses.get(c).and_then(|c| c.get(s)) {
                    let kind = section["type"].as_str().unwrap();
                    wishes["pins"][&codes[c]][kind] = section["id"].clone();
                }
            }
            let courses = codes
                .iter()
                .zip(courses)
                .map(|(code, sections)| json!({ "code": code, "sections": sections }))
                .collect();
            if missing == 0 {
                codes.push("NOPE".to_owned());
            }
            wishes["courses"] = json!(codes);
            Term { courses, wishes }
        })
}

fn allowed(code: &str, section: &SectionData, wishes: &Value) -> bool {
    let number = |v: &Value| v.as_u64();
    let times = section.meetings.iter().all(|m| {
        number(&wishes["earliest"]).is_none_or(|t| u64::from(m.start) >= t)
            && number(&wishes["latest"]).is_none_or(|t| u64::from(m.end) <= t)
            && !wishes["daysOff"]
                .as_array()
                .unwrap()
                .contains(&json!(m.day))
            && wishes["blocked"].as_array().unwrap().iter().all(|b| {
                b["day"] != json!(m.day)
                    || u64::from(m.start) >= number(&b["end"]).unwrap()
                    || u64::from(m.end) <= number(&b["start"]).unwrap()
            })
    });
    // A section the student chose is kept even when it is full or elsewhere.
    if let Some(pin) = wishes["pins"][code][&section.kind].as_str() {
        return pin == section.id && times;
    }
    let status = match section.status {
        Some(Status::Closed) => false,
        Some(Status::Full) => wishes["includeFull"] == true,
        Some(Status::Waitlist) | None => true,
    };
    let online = if section.meetings.is_empty() {
        section.online
    } else {
        section.meetings.iter().all(|m| m.online)
    };
    let place = match wishes["place"].as_str() {
        Some("online") => online,
        Some("campus") => !online,
        _ => true,
    };
    times && status && place
}

type Way<'a> = Vec<&'a SectionData>;

/// Every way to take one course, straight from the rules.
fn ways<'a>(course: &'a CourseData, wishes: &Value) -> Vec<Way<'a>> {
    let mut groups: BTreeSet<Option<u32>> = course
        .sections
        .iter()
        .flat_map(|s| s.groups.iter().map(|g| Some(*g)))
        .collect();
    if groups.is_empty() {
        groups.insert(None);
    }
    let mut out: Vec<Way> = Vec::new();
    for g in groups {
        let mut partial: Vec<Way> = vec![Vec::new()];
        let mut any = false;
        for kind in ["LEC", "LAB", "TUT"] {
            let of = |own: bool| -> Way {
                course
                    .sections
                    .iter()
                    .filter(|s| s.kind == kind)
                    .filter(|s| {
                        if own {
                            g.is_some_and(|g| s.groups.contains(&g))
                        } else {
                            s.groups.is_empty()
                        }
                    })
                    .collect()
            };
            let own = of(true);
            let list = if own.is_empty() { of(false) } else { own };
            if list.is_empty() {
                continue;
            }
            any = true;
            partial = partial
                .iter()
                .flat_map(|p| {
                    list.iter()
                        .filter(|s| allowed(&course.code, s, wishes))
                        .map(move |s| [p.clone(), vec![*s]].concat())
                })
                .collect();
        }
        for way in partial {
            if any && free(&way) && !out.iter().any(|w| ids(w) == ids(&way)) {
                out.push(way);
            }
        }
    }
    out
}

fn ids(way: &[&SectionData]) -> BTreeMap<String, String> {
    way.iter().map(|s| (s.kind.clone(), s.id.clone())).collect()
}

fn free(sections: &[&SectionData]) -> bool {
    (0..sections.len()).all(|i| {
        (i + 1..sections.len()).all(|j| {
            sections[i].meetings.iter().all(|a| {
                sections[j].meetings.iter().all(|b| {
                    (0..32).all(|w| {
                        let both = a.weeks >> w & 1 == 1 && b.weeks >> w & 1 == 1;
                        !both || a.day != b.day || a.end <= b.start || b.end <= a.start
                    })
                })
            })
        })
    })
}

type Times = Vec<Vec<(u8, u16, u16, u32, bool)>>;

fn times(all: &[Way]) -> Times {
    all.iter()
        .map(|sections| {
            let mut m: Vec<_> = sections
                .iter()
                .flat_map(|s| &s.meetings)
                .map(|m| (m.day, m.start, m.end, m.weeks, m.online))
                .collect();
            m.sort_unstable();
            m
        })
        .collect()
}

/// Every timetable: for each course, its sections.
fn brute<'a>(courses: &'a [CourseData], wishes: &Value) -> Vec<Vec<Way<'a>>> {
    let mut all: Vec<Vec<Way>> = vec![Vec::new()];
    for c in courses {
        let ways = ways(c, wishes);
        all = all
            .iter()
            .flat_map(|t| {
                ways.iter()
                    .map(move |w| [t.clone(), vec![w.clone()]].concat())
            })
            .filter(|t| free(&t.concat()))
            .collect();
    }
    all
}

/// How good a timetable is, counted minute by minute. Smaller is better.
fn score(timetable: &[Way], priorities: &[&str]) -> Vec<i64> {
    let mut busy = [[false; 1440]; 7];
    for m in timetable.iter().flatten().flat_map(|s| &s.meetings) {
        if m.weeks.count_ones() >= 3 {
            busy[usize::from(m.day)][usize::from(m.start)..usize::from(m.end)].fill(true);
        }
    }
    let (mut idle, mut bad) = (0i64, 0i64);
    for day in &busy {
        let Some(first) = day.iter().position(|b| *b) else {
            continue;
        };
        let last = day.iter().rposition(|b| *b).unwrap();
        // Class time since the last rest, short breaks included, and the current break.
        let (mut run, mut gap) = (0i64, 0i64);
        for busy in &day[first..=last] {
            if !busy {
                gap += 1;
                idle += 1;
                continue;
            }
            if gap >= 30 {
                bad += (run - 240).max(0) + (gap - 120).max(0);
                run = 0;
            } else {
                run += gap;
            }
            gap = 0;
            run += 1;
        }
        bad += (run - 240).max(0);
    }
    let classes = busy[..5].iter().filter(|d| d.contains(&true)).count();
    // The first section that has one speaks for the course: the lecture's, mostly.
    let sum = |of: fn(&SectionData) -> Option<u32>| -> i64 {
        timetable
            .iter()
            .map(|way| i64::from(way.iter().find_map(|s| of(s)).unwrap_or(0)))
            .sum()
    };
    let mut score: Vec<i64> = priorities
        .iter()
        .map(|p| match *p {
            "daysOff" => i64::try_from(classes).unwrap(),
            "goodBreaks" => (bad + 29) / 30,
            "professors" => -sum(|s| s.rating),
            _ => -sum(|s| s.grade),
        })
        .collect();
    score.push(idle);
    score
}

fn resolve<'a>(courses: &'a [CourseData], t: &Timetable) -> Vec<Way<'a>> {
    courses
        .iter()
        .filter(|c| t.contains_key(&c.code))
        .map(|c| {
            // In the order of the data, lectures first.
            c.sections
                .iter()
                .filter(|s| t[&c.code].get(&s.kind) == Some(&s.id))
                .collect()
        })
        .collect()
}

fn answer<T: serde::de::DeserializeOwned>(p: &mut Planner, method: &str, q: &Value) -> T {
    serde_json::from_slice(&call(p, method, q.to_string().as_bytes()).unwrap()).unwrap()
}

fn without(wishes: &Value, rule: &str) -> Value {
    let mut wishes = wishes.clone();
    wishes[rule] = match rule {
        "daysOff" | "blocked" => json!([]),
        "includeFull" => json!(true),
        "pins" => json!({}),
        _ => Value::Null,
    };
    wishes
}

fn load(term: &Term) -> (Vec<CourseData>, Planner) {
    let courses: Vec<CourseData> =
        serde_json::from_value(Value::Array(term.courses.clone())).unwrap();
    let mut planner = Planner::default();
    planner.load(courses.clone());
    (courses, planner)
}

/// How many of the other courses of `timetable` are not as in `current`.
fn moved(courses: &[CourseData], timetable: &[Way], current: &Timetable, except: &str) -> usize {
    let others = courses
        .iter()
        .zip(timetable)
        .filter(|(c, _)| c.code != except);
    others
        .filter(|(c, way)| current.get(&c.code) != Some(&ids(way)))
        .count()
}

proptest! {
    #[test]
    fn finds_exactly_the_timetables_that_exist(term in term()) {
        let (courses, mut planner) = load(&term);
        let is_missing = term.wishes["courses"].as_array().unwrap().len() > courses.len();
        let all = if is_missing { Vec::new() } else { brute(&courses, &term.wishes) };
        let truth: BTreeSet<Times> = all.iter().map(|t| times(t)).collect();

        let got: Arranged = answer(&mut planner, "arrange", &term.wishes);
        prop_assert!(!got.more);
        prop_assert_eq!(got.total as usize, truth.len());
        prop_assert_eq!(got.timetables.len(), truth.len().min(20));
        prop_assert_eq!(got.problem.is_some(), truth.is_empty());
        let shown: BTreeSet<Times> =
            got.timetables.iter().map(|t| times(&resolve(&courses, t))).collect();
        prop_assert_eq!(shown.len(), got.timetables.len(), "two timetables look the same");
        prop_assert!(shown.is_subset(&truth));
        let exact: BTreeSet<_> =
            all.iter().map(|t| t.iter().map(|w| ids(w)).collect::<Vec<_>>()).collect();
        for t in &got.timetables {
            prop_assert!(exact.contains(&t.values().cloned().collect::<Vec<_>>()));
        }

        // The first is the best there is.
        if let Some(first) = got.timetables.first() {
            let priorities: Vec<&str> =
                term.wishes["priorities"].as_array().unwrap().iter().map(|p| p.as_str().unwrap()).collect();
            let best = all.iter().map(|t| score(t, &priorities)).min().unwrap();
            prop_assert_eq!(score(&resolve(&courses, first), &priorities), best);
        }
        let again: Arranged = answer(&mut planner, "arrange", &term.wishes);
        prop_assert_eq!(again.timetables, got.timetables, "the same question got another answer");
    }

    #[test]
    fn says_exactly_what_is_in_the_way(term in term()) {
        let (courses, mut planner) = load(&term);
        let got: Arranged = answer(&mut planner, "arrange", &term.wishes);
        let Some(problem) = got.problem else { return Ok(()) };
        let is_missing = term.wishes["courses"].as_array().unwrap().len() > courses.len();
        prop_assert_eq!(!problem.missing.is_empty(), is_missing);

        // Which courses fit, by trying every set of them: the bits of `set`.
        let some = |set: usize| -> Vec<CourseData> {
            let is_in = |(i, _): &(usize, &CourseData)| set >> i & 1 == 1;
            courses.iter().enumerate().filter(is_in).map(|(_, c)| c.clone()).collect()
        };
        let fits = |set: usize, wishes: &Value| !brute(&some(set), wishes).is_empty();
        let names = |set: usize| -> Vec<String> { some(set).iter().map(|c| c.code.clone()).collect() };
        let every = (1 << courses.len()) - 1;
        let size = |set: usize| set.count_ones();

        // Every course that cannot be taken, then the smallest groups that do not fit.
        let alone = |i: &usize| fits(1 << i, &term.wishes);
        let (possible, stuck): (Vec<usize>, Vec<usize>) = (0..courses.len()).partition(alone);
        let possible: usize = possible.iter().map(|i| 1 << i).sum();
        let groups: Vec<usize> = (1..=every)
            .filter(|set| set & !possible == 0 && size(*set) > 1 && !fits(*set, &term.wishes))
            .collect();
        let least = groups.iter().map(|g| size(*g)).min();
        let expected: BTreeSet<Vec<String>> = stuck.iter().map(|i| names(1 << i))
            .chain(groups.iter().filter(|g| Some(size(**g)) == least).map(|g| names(*g)))
            .collect();
        let named: BTreeSet<_> = problem.conflicts.iter().map(|c| c.courses.clone()).collect();
        prop_assert_eq!(&named, &expected);

        // The smallest sets of rules in the way, for each conflict and for all courses.
        let smallest = |set: usize| -> BTreeSet<Vec<&str>> {
            let sets = (1..1usize << RULES.len()).filter_map(|rules| {
                let dropped: Vec<&str> =
                    (0..RULES.len()).filter(|i| rules >> i & 1 == 1).map(|i| RULES[i]).collect();
                let used = |rule: &&str| without(&term.wishes, rule) != term.wishes;
                let wishes = dropped.iter().fold(term.wishes.clone(), |w, rule| without(&w, rule));
                (dropped.iter().all(used) && fits(set, &wishes)).then_some(dropped)
            });
            let sets: Vec<_> = sets.collect();
            let least = sets.iter().map(Vec::len).min();
            sets.into_iter().filter(|s| Some(s.len()) == least).collect()
        };
        let plain = |rules: &Vec<Rule>| -> Vec<String> {
            serde_json::from_value(serde_json::to_value(rules).unwrap()).unwrap()
        };
        let text = |sets: BTreeSet<Vec<&str>>| -> BTreeSet<Vec<String>> {
            sets.iter().map(|s| s.iter().map(ToString::to_string).collect()).collect()
        };
        for conflict in &problem.conflicts {
            let set = (0..courses.len())
                .filter(|i| conflict.courses.contains(&courses[*i].code)).map(|i| 1 << i).sum();
            let rules = text(smallest(set));
            if conflict.rules.is_empty() {
                prop_assert!(rules.is_empty());
            } else {
                prop_assert!(rules.contains(&plain(&conflict.rules)));
            }
            // The time named is in every way of taking either course.
            for course in some(set).iter().filter(|_| conflict.at.is_some()) {
                let at = conflict.at.unwrap();
                for way in ways(course, &term.wishes) {
                    prop_assert!(way.iter().flat_map(|s| &s.meetings).any(
                        |m| m.day == at.day && m.start <= at.start && m.end >= at.end
                    ));
                }
            }
        }
        let drop: BTreeSet<_> = problem.drop.iter().map(plain).collect();
        let expected =
            if fits(every, &term.wishes) { BTreeSet::new() } else { text(smallest(every)) };
        if expected.len() <= 8 {
            prop_assert_eq!(drop, expected);
        } else {
            prop_assert!(drop.len() == 8 && drop.is_subset(&expected));
        }

        // The fewest courses to remove, with at least one left.
        let kept: Vec<usize> = (1..=every).filter(|set| fits(*set, &term.wishes)).collect();
        let most = kept.iter().map(|s| size(*s)).max();
        let missing = || problem.missing.iter().cloned();
        let expected: BTreeSet<Vec<String>> = kept.iter()
            .filter(|s| Some(size(**s)) == most)
            .map(|s| names(every & !s).into_iter().chain(missing()).collect())
            .collect();
        prop_assert_eq!(problem.remove.into_iter().collect::<BTreeSet<_>>(), expected);
    }

    #[test]
    fn swaps_offer_every_section_and_move_as_little_as_possible(term in term(), pick in 0..20usize) {
        let (courses, mut planner) = load(&term);
        let got: Arranged = answer(&mut planner, "arrange", &term.wishes);
        if got.timetables.is_empty() { return Ok(()) }
        let current = &got.timetables[pick % got.timetables.len()];
        let query = json!({ "wishes": term.wishes, "current": current, "course": "C0" });
        let swaps: Vec<Swap> = answer(&mut planner, "swaps", &query);

        let mut open = term.wishes.clone();
        open["pins"].as_object_mut().unwrap().remove("C0");
        let mut expected: BTreeMap<_, usize> = BTreeMap::new();
        let all = brute(&courses, &open);
        for t in all.iter().filter(|t| ids(&t[0]) != current["C0"]) {
            let moves = moved(&courses, t, current, "C0");
            let least = expected.entry(ids(&t[0])).or_insert(moves);
            *least = moves.min(*least);
        }
        let offered: BTreeMap<_, _> =
            swaps.iter().map(|s| (s.sections.clone(), s.moves.len())).collect();
        prop_assert_eq!(offered.len(), swaps.len());
        prop_assert_eq!(offered, expected);
        prop_assert!(swaps.is_sorted_by_key(|s| s.moves.len()));
        for s in &swaps {
            prop_assert_eq!(&s.timetable["C0"], &s.sections);
            let result = resolve(&courses, &s.timetable);
            prop_assert_eq!(result.len(), courses.len());
            prop_assert!(all.iter().any(|t| t.iter().map(|w| ids(w)).eq(result.iter().map(|w| ids(w)))));
            prop_assert_eq!(moved(&courses, &result, current, "C0"), s.moves.len());
        }
    }

    #[test]
    fn additions_are_exactly_the_courses_that_fit(term in term(), pick in 0..20usize) {
        let (courses, mut planner) = load(&term);
        // The first course is not taken yet.
        let mut wishes = term.wishes.clone();
        wishes["courses"].as_array_mut().unwrap().retain(|c| c != "C0" && c != "NOPE");
        let got: Arranged = answer(&mut planner, "arrange", &wishes);
        if got.timetables.is_empty() && courses.len() > 1 { return Ok(()) }
        let current = got.timetables.get(pick % got.timetables.len().max(1)).cloned().unwrap_or_default();

        let least = brute(&courses, &wishes).iter().map(|t| moved(&courses, t, &current, "C0")).min();
        for moves in [false, true] {
            let found: Vec<Addition> = answer(&mut planner, "additions", &json!({
                "wishes": wishes, "current": current, "candidates": ["C0", "C1", "NOPE"], "allowMoves": moves,
            }));
            let expected = least.filter(|n| moves || *n == 0);
            let offered: Vec<_> = found.iter().filter(|a| a.course == "C0").collect();
            prop_assert_eq!(offered.first().map(|a| a.moves.len()), expected);
            for a in &found {
                prop_assert_eq!(&a.course, "C0");
                let result = resolve(&courses, &a.timetable);
                prop_assert_eq!(result.len(), courses.len());
                prop_assert!(free(&result.concat()));
                prop_assert_eq!(moved(&courses, &result, &current, "C0"), a.moves.len());
            }
        }
    }

    #[test]
    fn never_panics_on_arbitrary_bytes(method in "arrange|swaps|additions|load", bytes in ".{0,200}") {
        let _ = call(&mut Planner::default(), &method, bytes.as_bytes());
    }
}
