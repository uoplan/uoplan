use serde_json::{json, Value};
use uoplan_engine::{call, Planner};

/// Weeks 0 to 11.
const TERM: u32 = 0xFFF;

fn section(id: &str, kind: &str, groups: &[u32], meetings: Value) -> Value {
    json!({ "id": id, "type": kind, "groups": groups, "meetings": meetings })
}

fn planner(courses: Value) -> Planner {
    let mut planner = Planner::default();
    call(&mut planner, "load", courses.to_string().as_bytes()).unwrap();
    planner
}

fn ask(planner: &mut Planner, method: &str, request: Value) -> Value {
    serde_json::from_slice(&call(planner, method, request.to_string().as_bytes()).unwrap()).unwrap()
}

/// CSI has two lectures with their own labs; MAT has one lecture on Monday at 10.
fn small() -> Planner {
    planner(json!([
        { "code": "CSI", "sections": [
            section("A00", "LEC", &[1], json!([[0, 600, 680, TERM]])),
            section("B00", "LEC", &[2], json!([[1, 600, 680, TERM]])),
            section("A01", "LAB", &[1], json!([[2, 600, 680, TERM]])),
            section("B01", "LAB", &[2], json!([[3, 600, 680, TERM]])),
            section("B02", "LAB", &[2], json!([[4, 600, 680, TERM]])),
        ]},
        { "code": "MAT", "sections": [
            section("A00", "LEC", &[], json!([[0, 600, 680, TERM]])),
            section("B00", "LEC", &[], json!([[1, 600, 680, TERM]])),
        ]},
        { "code": "WEB", "sections": [section("A00", "LEC", &[], json!([]))] },
    ]))
}

#[test]
fn labs_stay_with_their_lecture() {
    let out = ask(&mut small(), "arrange", json!({ "courses": ["CSI"] }));
    assert_eq!(out["total"], 3);
    for t in out["timetables"].as_array().unwrap() {
        let id = |kind: &str| t["CSI"][kind].as_str().unwrap()[..1].to_owned();
        assert_eq!(id("LEC"), id("LAB"));
    }
}

#[test]
fn a_course_without_class_times_fits_anywhere() {
    let out = ask(
        &mut small(),
        "arrange",
        json!({ "courses": ["CSI", "MAT", "WEB"] }),
    );
    assert_eq!(out["total"], 3);
    assert_eq!(out["timetables"][0]["WEB"]["LEC"], "A00");
}

#[test]
fn a_component_only_another_lecture_has_is_skipped() {
    let mut p = planner(json!([{ "code": "CML", "sections": [
        section("A00", "LEC", &[1], json!([[0, 600, 680, TERM]])),
        section("B00", "LEC", &[2], json!([[1, 600, 680, TERM]])),
        section("B01", "TUT", &[2], json!([[2, 600, 680, TERM]])),
    ]}]));
    let out = ask(
        &mut p,
        "arrange",
        json!({ "courses": ["CML"], "pins": { "CML": { "LEC": "A00" } } }),
    );
    assert_eq!(out["timetables"][0], json!({ "CML": { "LEC": "A00" } }));
}

#[test]
fn courses_in_alternate_weeks_share_a_time() {
    let lab = |weeks: u32| json!([section("A00", "LAB", &[], json!([[0, 600, 780, weeks]]))]);
    let mut p = planner(json!([
        { "code": "ODD", "sections": lab(0b0101_0101) },
        { "code": "EVEN", "sections": lab(0b1010_1010) },
        { "code": "ALL", "sections": lab(TERM) },
    ]));
    assert_eq!(
        ask(&mut p, "arrange", json!({ "courses": ["ODD", "EVEN"] }))["total"],
        1
    );
    let out = ask(&mut p, "arrange", json!({ "courses": ["ODD", "ALL"] }));
    let conflict = &out["problem"]["conflicts"][0];
    assert_eq!(conflict["courses"], json!(["ODD", "ALL"]));
}

#[test]
fn says_which_rule_leaves_nothing() {
    let out = ask(
        &mut small(),
        "arrange",
        json!({ "courses": ["CSI", "NOPE"], "earliest": 660, "latest": 1000 }),
    );
    assert_eq!(out["problem"]["missing"], json!(["NOPE"]));
    assert_eq!(
        out["problem"]["conflicts"],
        json!([{ "courses": ["CSI"], "rules": ["earliest"], "at": null }])
    );
    assert_eq!(out["problem"]["drop"], json!([["earliest"]]));
}

#[test]
fn the_first_priority_wins() {
    let section = |id: &str, day: u32, rating: u32| json!({ "id": id, "type": "LEC", "rating": rating, "meetings": [[day, 600, 680, TERM]] });
    let mut p = planner(json!([
        { "code": "X", "sections": [section("A00", 0, 30)] },
        { "code": "Y", "sections": [section("SAME", 0, 30), section("GOOD", 1, 50)] },
        { "code": "Y2", "sections": [
            { "id": "SAME", "type": "LEC", "rating": 30, "meetings": [[0, 700, 780, TERM]] },
            section("GOOD", 1, 50),
        ] },
    ]));
    let mut first = |priorities: Value| {
        let out = ask(
            &mut p,
            "arrange",
            json!({ "courses": ["X", "Y2"], "priorities": priorities }),
        );
        out["timetables"][0]["Y2"]["LEC"]
            .as_str()
            .unwrap()
            .to_owned()
    };
    assert_eq!(first(json!(["daysOff", "professors"])), "SAME");
    assert_eq!(first(json!(["professors", "daysOff"])), "GOOD");
}

#[test]
fn full_sections_need_asking_for_unless_pinned() {
    let mut p = planner(json!([{ "code": "X", "sections": [
        { "id": "A00", "type": "LEC", "status": "full", "meetings": [[0, 600, 680, TERM]] },
    ]}]));
    let out = ask(&mut p, "arrange", json!({ "courses": ["X"] }));
    assert_eq!(out["problem"]["drop"], json!([["includeFull"]]));
    assert_eq!(
        ask(
            &mut p,
            "arrange",
            json!({ "courses": ["X"], "includeFull": true })
        )["total"],
        1
    );
    let pinned = json!({ "courses": ["X"], "pins": { "X": { "LEC": "A00" } } });
    assert_eq!(ask(&mut p, "arrange", pinned)["total"], 1);
}

#[test]
fn a_swap_says_what_else_moves() {
    let current = json!({ "CSI": { "LEC": "A00", "LAB": "A01" }, "MAT": { "LEC": "B00" } });
    let out = ask(
        &mut small(),
        "swaps",
        json!({ "wishes": { "courses": ["CSI", "MAT"] }, "current": current, "course": "CSI" }),
    );
    // Both B lectures clash with MAT B00, so MAT moves to A00.
    assert_eq!(out.as_array().unwrap().len(), 2);
    for swap in out.as_array().unwrap() {
        assert_eq!(swap["moves"], json!(["MAT"]));
        assert_eq!(swap["timetable"]["MAT"]["LEC"], "A00");
    }
}

#[test]
fn additions_move_other_courses_only_when_allowed() {
    let mut p = small();
    let mut add = |moves: bool| {
        ask(
            &mut p,
            "additions",
            json!({
                "wishes": { "courses": ["MAT"], "pins": { "CSI": { "LEC": "A00" } } },
                "current": { "MAT": { "LEC": "A00" } },
                "candidates": ["CSI", "WEB", "MAT", "NOPE"],
                "allowMoves": moves,
            }),
        )
    };
    assert_eq!(add(false).as_array().unwrap().len(), 1);
    let moved = add(true);
    assert_eq!(moved[0]["course"], "CSI");
    assert_eq!(moved[0]["moves"], json!(["MAT"]));
}

#[test]
fn bad_input_is_an_error_not_a_crash() {
    let mut p = small();
    assert!(call(&mut p, "arrange", b"{").is_err());
    assert!(call(&mut p, "nope", b"{}").is_err());
    let bad =
        json!([{ "code": "X", "sections": [section("A", "LEC", &[], json!([[9, 1, 2, 3]]))] }]);
    assert!(call(&mut p, "load", bad.to_string().as_bytes()).is_err());
    assert_eq!(ask(&mut p, "arrange", json!({}))["timetables"], json!([]));
}

#[test]
fn online_and_campus_sections_can_be_told_apart() {
    let mut p = planner(json!([{ "code": "X", "sections": [
        { "id": "LIVE", "type": "LEC", "meetings": [[0, 600, 680, TERM, 1]] },
        { "id": "ROOM", "type": "LEC", "meetings": [[1, 600, 680, TERM]] },
        { "id": "ANY", "type": "LEC", "online": true },
    ]}]));
    let mut total = |place: &str| {
        ask(
            &mut p,
            "arrange",
            json!({ "courses": ["X"], "place": place }),
        )["total"]
            .clone()
    };
    assert_eq!((total("online"), total("campus")), (json!(2), json!(1)));
}

#[test]
fn the_first_of_two_lectures_at_one_time_is_the_one_the_student_would_rank_higher() {
    let at = |id: &str, rating: u32, grade: u32| json!({ "id": id, "type": "LEC", "rating": rating, "grade": grade, "meetings": [[0, 600, 680, TERM]] });
    let mut p = planner(json!([
        { "code": "X", "sections": [at("KIND", 30, 380), at("LIKED", 48, 300)] },
    ]));
    let mut first = |priorities: Value| {
        let wishes = json!({ "courses": ["X"], "priorities": priorities });
        ask(&mut p, "arrange", wishes)["timetables"][0]["X"]["LEC"].clone()
    };
    assert_eq!(first(json!(["grades", "professors"])), "KIND");
    assert_eq!(first(json!(["professors", "grades"])), "LIKED");
}

#[test]
fn suggests_nothing_when_a_course_is_not_offered() {
    let out = ask(&mut small(), "arrange", json!({ "courses": ["NOPE"] }));
    assert_eq!(out["problem"]["missing"], json!(["NOPE"]));
    assert_eq!(out["problem"]["drop"], json!([]));
}

/// Courses with one lecture each, on Monday at these hours.
fn mondays(hours: &[(u32, u32)]) -> Planner {
    let course = |(i, (from, to)): (usize, &(u32, u32))| {
        let times = json!([[0, from * 60, to * 60, TERM]]);
        json!({ "code": format!("C{i}"), "sections": [section("A00", "LEC", &[], times)] })
    };
    planner(hours.iter().enumerate().map(course).collect())
}

#[test]
fn says_which_courses_overlap_and_when() {
    let mut p = mondays(&[(10, 12), (14, 15), (11, 13)]);
    let out = ask(&mut p, "arrange", json!({ "courses": ["C0", "C1", "C2"] }));
    assert_eq!(
        out["problem"],
        json!({
            "missing": [],
            "conflicts": [{
                "courses": ["C0", "C2"],
                "rules": [],
                "at": { "day": 0, "start": 660, "end": 720 },
            }],
            "drop": [],
            // The one added last comes first.
            "remove": [["C2"], ["C0"]],
        })
    );
}

#[test]
fn names_the_fewest_courses_to_remove() {
    let mut p = mondays(&[(10, 11), (10, 11), (12, 13), (10, 11)]);
    let wishes = json!({ "courses": ["C0", "C1", "C2", "C3", "NOPE"] });
    assert_eq!(
        ask(&mut p, "arrange", wishes)["problem"]["remove"],
        json!([
            ["C1", "C3", "NOPE"],
            ["C0", "C3", "NOPE"],
            ["C0", "C1", "NOPE"]
        ])
    );
}

#[test]
fn finds_three_courses_that_only_fit_two_at_a_time() {
    let either = json!([
        section("A00", "LEC", &[], json!([[0, 600, 680, TERM]])),
        section("B00", "LEC", &[], json!([[1, 600, 680, TERM]])),
    ]);
    let course = |code: &str| json!({ "code": code, "sections": either });
    let mut p = planner(json!([course("X"), course("Y"), course("Z")]));
    let out = ask(&mut p, "arrange", json!({ "courses": ["X", "Y", "Z"] }));
    assert_eq!(
        out["problem"]["conflicts"],
        json!([{ "courses": ["X", "Y", "Z"], "rules": [], "at": null }])
    );
}

#[test]
fn names_two_rules_when_dropping_one_is_not_enough() {
    let mut p = mondays(&[(8, 18)]);
    let wishes = json!({ "courses": ["C0"], "earliest": 600, "latest": 960, "daysOff": [4] });
    let out = ask(&mut p, "arrange", wishes);
    assert_eq!(out["problem"]["drop"], json!([["earliest", "latest"]]));
}

#[test]
fn many_courses_that_cannot_fit_are_still_explained_quickly() {
    // Fourteen courses for ten places: hopeless, but only after trying a great deal.
    let sections: Vec<Value> = (0..10)
        .map(|s| {
            section(
                &format!("S{s}"),
                "LEC",
                &[],
                json!([[s / 5, 480 + s % 5 * 90, 560 + s % 5 * 90, TERM]]),
            )
        })
        .collect();
    let codes: Vec<String> = (0..14).map(|c| format!("C{c}")).collect();
    let courses: Vec<Value> = codes
        .iter()
        .map(|c| json!({ "code": c, "sections": sections }))
        .collect();
    let start = std::time::Instant::now();
    let out = ask(
        &mut planner(json!(courses)),
        "arrange",
        json!({ "courses": codes, "earliest": 400 }),
    );
    assert_eq!(out["total"], 0);
    assert!(out["problem"].is_object());
    assert!(start.elapsed().as_secs() < 10, "{:?}", start.elapsed());
}

#[test]
fn a_search_too_large_to_finish_still_gives_good_timetables() {
    // Ten sections each, ten courses, all at different times: ten billion timetables.
    let courses: Vec<Value> = (0..10)
        .map(|c| {
            let sections: Vec<Value> = (0..10)
                .map(|s| {
                    let start = 480 + c / 5 * 400 + s * 40;
                    section(
                        &format!("S{s}"),
                        "LEC",
                        &[],
                        json!([[c % 5, start, start + 40, TERM]]),
                    )
                })
                .collect();
            json!({ "code": format!("C{c}"), "sections": sections })
        })
        .collect();
    let codes: Vec<String> = (0..10).map(|c| format!("C{c}")).collect();
    let out = ask(
        &mut planner(json!(courses)),
        "arrange",
        json!({ "courses": codes }),
    );
    assert_eq!(out["more"], true);
    assert_eq!(out["timetables"].as_array().unwrap().len(), 20);
}
