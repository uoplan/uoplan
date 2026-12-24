//! Checks the engine against a slow, obviously correct solver on random terms.
//! `PROPTEST_CASES=100000 cargo test --release --test fuzz` for a longer run.

use proptest::prelude::*;
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet};
use uoplan_engine::api::{Arranged, CourseData, SectionData, Swap, Timetable};
use uoplan_engine::{call, Planner};

#[derive(Debug, Clone)]
struct Term {
    courses: Vec<Value>,
    wishes: Value,
}

fn meeting() -> impl Strategy<Value = Value> {
    let weeks = prop_oneof![
        Just(0xFFFu32),
        Just(0x555),
        Just(0xAAA),
        Just(0x3F),
        1..0xFFFu32
    ];
    (0..5u32, 0..5u32, 1..3u32, weeks).prop_map(|(day, slot, len, weeks)| {
        json!([day, 540 + slot * 90, 540 + slot * 90 + len * 80, weeks])
    })
}

fn section(kind: &'static str) -> impl Strategy<Value = Value> {
    (
        prop::collection::vec(meeting(), 0..3),
        prop::collection::vec(1..3u32, 0..2),
        prop_oneof![4 => Just(None), 1 => Just(Some("full")), 1 => Just(Some("closed"))],
        10..50u32,
    )
        .prop_map(move |(meetings, groups, status, rating)| {
            json!({ "type": kind, "meetings": meetings, "groups": groups, "status": status, "rating": rating })
        })
}

fn course() -> impl Strategy<Value = Vec<Value>> {
    (
        prop::collection::vec(section("LEC"), 1..4),
        prop::collection::vec(section("LAB"), 0..4),
    )
        .prop_map(|(lectures, labs)| {
            let mut all = [lectures, labs].concat();
            for (i, s) in all.iter_mut().enumerate() {
                s["id"] = json!(format!("S{i}"));
            }
            all
        })
}

fn term() -> impl Strategy<Value = Term> {
    let wishes = (
        prop::option::of(prop_oneof![Just(600u32), Just(700)]),
        prop::option::of(Just(900u32)),
        prop::collection::vec(0..5u32, 0..2),
        prop::option::of((0..5u32, 600..700u32)),
        any::<bool>(),
        Just(vec!["daysOff", "goodBreaks", "professors", "grades"]).prop_shuffle(),
    );
    (prop::collection::vec(course(), 1..5), wishes).prop_map(
        |(courses, (earliest, latest, days_off, block, full, priorities))| {
            let codes: Vec<String> = (0..courses.len()).map(|i| format!("C{i}")).collect();
            let courses = codes
                .iter()
                .zip(courses)
                .map(|(code, sections)| json!({ "code": code, "sections": sections }))
                .collect();
            let blocked: Vec<Value> = block
                .iter()
                .map(|(d, s)| json!({ "day": d, "start": s, "end": s + 60 }))
                .collect();
            let wishes = json!({
                "courses": codes, "earliest": earliest, "latest": latest, "daysOff": days_off,
                "blocked": blocked, "includeFull": full, "priorities": priorities,
            });
            Term { courses, wishes }
        },
    )
}

fn allowed(section: &SectionData, wishes: &Value) -> bool {
    let number = |v: &Value| v.as_u64();
    let status = match section.status {
        Some(uoplan_engine::api::Status::Closed) => false,
        Some(uoplan_engine::api::Status::Full) => wishes["includeFull"] == true,
        _ => true,
    };
    status
        && section.meetings.iter().all(|m| {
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
        })
}

/// Every way to take one course, straight from the rules.
fn ways<'a>(course: &'a CourseData, wishes: &Value) -> Vec<Vec<&'a SectionData>> {
    let groups: BTreeSet<u32> = course
        .sections
        .iter()
        .flat_map(|s| s.groups.clone())
        .collect();
    let groups: Vec<Option<u32>> = if groups.is_empty() {
        vec![None]
    } else {
        groups.into_iter().map(Some).collect()
    };
    let mut out = Vec::new();
    for g in groups {
        let mut partial: Vec<Vec<&SectionData>> = vec![Vec::new()];
        let mut any = false;
        for kind in ["LEC", "LAB"] {
            let of = |own: bool| -> Vec<&SectionData> {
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
            let list = if of(true).is_empty() {
                of(false)
            } else {
                of(true)
            };
            if list.is_empty() {
                continue;
            }
            any = true;
            partial = partial
                .iter()
                .flat_map(|p| {
                    list.iter()
                        .filter(|s| allowed(s, wishes))
                        .map(move |s| [p.clone(), vec![*s]].concat())
                })
                .collect();
        }
        if any {
            out.extend(partial.into_iter().filter(|p| free(p)));
        }
    }
    out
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

type Times = Vec<Vec<(u8, u16, u16, u32)>>;

fn times(way: &[Vec<&SectionData>]) -> Times {
    way.iter()
        .map(|sections| {
            let mut m: Vec<_> = sections
                .iter()
                .flat_map(|s| s.meetings.iter().map(|m| (m.day, m.start, m.end, m.weeks)))
                .collect();
            m.sort_unstable();
            m
        })
        .collect()
}

fn brute(courses: &[CourseData], wishes: &Value) -> BTreeSet<Times> {
    let mut all: Vec<Vec<Vec<&SectionData>>> = vec![Vec::new()];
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
    all.iter().map(|t| times(t)).collect()
}

fn resolve<'a>(courses: &'a [CourseData], t: &Timetable) -> Vec<Vec<&'a SectionData>> {
    courses
        .iter()
        .filter(|c| t.contains_key(&c.code))
        .map(|c| {
            t[&c.code]
                .iter()
                .map(|(k, id)| {
                    c.sections
                        .iter()
                        .find(|s| s.kind == *k && s.id == *id)
                        .unwrap()
                })
                .collect()
        })
        .collect()
}

fn answer<T: serde::de::DeserializeOwned>(p: &mut Planner, method: &str, q: &Value) -> T {
    serde_json::from_slice(&call(p, method, q.to_string().as_bytes()).unwrap()).unwrap()
}

proptest! {
    #[test]
    fn finds_exactly_the_timetables_that_exist(term in term()) {
        let courses: Vec<CourseData> =
            serde_json::from_value(Value::Array(term.courses.clone())).unwrap();
        let mut planner = Planner::default();
        planner.load(courses.clone());
        let truth = brute(&courses, &term.wishes);

        let got: Arranged = answer(&mut planner, "arrange", &term.wishes);
        prop_assert!(!got.more);
        prop_assert_eq!(got.total as usize, truth.len());
        prop_assert_eq!(got.timetables.len(), truth.len().min(20));
        prop_assert_eq!(got.problem.is_some(), truth.is_empty());
        let shown: BTreeSet<Times> =
            got.timetables.iter().map(|t| times(&resolve(&courses, t))).collect();
        prop_assert_eq!(shown.len(), got.timetables.len(), "two timetables look the same");
        prop_assert!(shown.is_subset(&truth));

        // Dropping a suggested rule really does help.
        if let Some(problem) = &got.problem {
            for rule in &problem.drop {
                let mut wishes = term.wishes.clone();
                let key = serde_json::to_value(rule).unwrap();
                let key = key.as_str().unwrap();
                wishes[key] = match key {
                    "daysOff" | "blocked" => json!([]),
                    "includeFull" => json!(true),
                    _ => Value::Null,
                };
                prop_assert!(!brute(&courses, &wishes).is_empty(), "{} does not help", key);
            }
        }

        // Every swap is a real timetable, reports its moves, and none is missed.
        if let Some(current) = got.timetables.first() {
            let query = json!({ "wishes": term.wishes, "current": current, "course": "C0" });
            let swaps: Vec<Swap> = answer(&mut planner, "swaps", &query);
            let mut reachable: BTreeSet<Vec<_>> = BTreeSet::new();
            reachable.insert(times(&resolve(&courses, current))[0].clone());
            for s in &swaps {
                let result = times(&resolve(&courses, &s.timetable));
                prop_assert!(truth.contains(&result));
                prop_assert_eq!(&s.timetable["C0"], &s.sections);
                let moved: BTreeMap<_, _> = s.timetable.iter()
                    .filter(|(c, sections)| *c != "C0" && current[*c] != **sections).collect();
                prop_assert_eq!(moved.len(), s.moves.len());
                reachable.insert(result[0].clone());
            }
            let expected: BTreeSet<Vec<_>> = truth.iter().map(|t| t[0].clone()).collect();
            prop_assert_eq!(reachable, expected);
        }
    }

    #[test]
    fn never_panics_on_arbitrary_bytes(method in "arrange|swaps|additions|load", bytes in ".{0,200}") {
        let _ = call(&mut Planner::default(), &method, bytes.as_bytes());
    }
}
