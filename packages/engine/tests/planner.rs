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
    assert_eq!(out["problem"]["clashes"], json!([["ODD", "ALL"]]));
}

#[test]
fn says_which_rule_leaves_nothing() {
    let out = ask(
        &mut small(),
        "arrange",
        json!({ "courses": ["CSI", "NOPE"], "earliest": 660, "latest": 1000 }),
    );
    assert_eq!(out["problem"]["missing"], json!(["NOPE"]));
    assert_eq!(out["problem"]["ruledOut"], json!(["CSI"]));
    assert_eq!(out["problem"]["drop"], json!(["earliest"]));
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
    assert_eq!(out["problem"]["drop"], json!(["includeFull"]));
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
