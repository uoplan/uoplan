//! The JSON messages the engine reads and writes. `packages/planner/src/engine.ts`
//! holds the matching TypeScript types.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// One course of a term's section file (`packages/data/src/schema.ts`).
#[derive(Debug, Clone, Deserialize)]
pub struct CourseData {
    pub code: String,
    pub sections: Vec<SectionData>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default)]
pub struct SectionData {
    /// "A00"; unique within its course and type.
    pub id: String,
    /// "LEC", "LAB", …: a student takes one section of each type.
    #[serde(rename = "type")]
    pub kind: String,
    /// Lecture groups this section belongs to. Empty: it goes with any.
    pub groups: Vec<u32>,
    /// Absent means open.
    pub status: Option<Status>,
    pub meetings: Vec<Meeting>,
    /// Taught online without class times.
    pub online: bool,
    /// The best instructor's rating out of 5, times 10.
    pub rating: Option<u32>,
    /// Average grade point with this instructor (or in the course), times 100.
    pub grade: Option<u32>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Full,
    Waitlist,
    Closed,
}

/// `[day, start, end, weeks]` or `[day, start, end, weeks, online]`. Day 0 is
/// Monday, times are minutes after midnight, bit `n` of `weeks` is week `n`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Meeting {
    pub day: u8,
    pub start: u16,
    pub end: u16,
    pub weeks: u32,
    pub online: bool,
}

impl Meeting {
    pub fn clashes(&self, other: &Meeting) -> bool {
        self.day == other.day
            && self.start < other.end
            && other.start < self.end
            && self.weeks & other.weeks != 0
    }
}

impl<'de> Deserialize<'de> for Meeting {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        use serde::de::Error;
        let parts = Vec::<u32>::deserialize(deserializer)?;
        let [day, start, end, weeks, rest @ ..] = parts.as_slice() else {
            return Err(D::Error::custom(
                "a meeting needs day, start, end and weeks",
            ));
        };
        let small = |n: u32| u16::try_from(n).ok().filter(|n| *n <= 24 * 60);
        match (
            u8::try_from(*day).ok().filter(|d| *d < 7),
            small(*start),
            small(*end),
        ) {
            (Some(day), Some(start), Some(end)) if start < end => Ok(Meeting {
                day,
                start,
                end,
                weeks: *weeks,
                online: rest.first() == Some(&1),
            }),
            _ => Err(D::Error::custom("a meeting has an impossible day or time")),
        }
    }
}

/// What the student wants. Shared by every query.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Wishes {
    pub courses: Vec<String>,
    /// Sections the student fixed: course -> type -> section id.
    pub pins: BTreeMap<String, BTreeMap<String, String>>,
    pub earliest: Option<u16>,
    pub latest: Option<u16>,
    pub days_off: Vec<u8>,
    pub blocked: Vec<Block>,
    pub place: Option<Place>,
    pub include_full: bool,
    /// Most important first.
    pub priorities: Vec<Priority>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Place {
    Campus,
    Online,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Block {
    pub day: u8,
    pub start: u16,
    pub end: u16,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Priority {
    DaysOff,
    GoodBreaks,
    Professors,
    Grades,
}

/// Course -> type -> section id.
pub type Timetable = BTreeMap<String, BTreeMap<String, String>>;

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Arranged {
    /// Best first, no two with the same class times.
    pub timetables: Vec<Timetable>,
    /// How many different timetables exist.
    pub total: u32,
    /// The search stopped early, so `total` is a minimum.
    pub more: bool,
    /// Set when nothing fits.
    pub problem: Option<Problem>,
}

/// Why nothing fits. Of what could help, only the smallest changes are named.
#[derive(Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Problem {
    /// Courses with no sections this term at all.
    pub missing: Vec<String>,
    /// Courses that cannot be taken: single ones first, then the smallest groups that do
    /// not fit together.
    pub conflicts: Vec<Conflict>,
    /// Sets of rules: without any one set, all courses that have sections fit.
    pub drop: Vec<Vec<Rule>>,
    /// Sets of courses: without any one set, the others fit. Courses that have to go
    /// anyway are in each.
    pub remove: Vec<Vec<String>>,
}

#[derive(Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Conflict {
    pub courses: Vec<String>,
    /// The rules that are in the way. Empty: they never fit.
    pub rules: Vec<Rule>,
    /// Where two courses overlap, when that is the same in all their sections.
    pub at: Option<Block>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Rule {
    Earliest,
    Latest,
    DaysOff,
    Blocked,
    Place,
    IncludeFull,
    Pins,
}

#[derive(Debug, Deserialize)]
pub struct SwapQuery {
    pub wishes: Wishes,
    pub current: Timetable,
    /// The course whose other sections are wanted.
    pub course: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Swap {
    /// The course's sections, type -> id.
    pub sections: BTreeMap<String, String>,
    /// Other courses that have to change section to make room.
    pub moves: Vec<String>,
    /// The whole timetable after the swap.
    pub timetable: Timetable,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddQuery {
    pub wishes: Wishes,
    pub current: Timetable,
    pub candidates: Vec<String>,
    /// Also try moving the current courses' sections to make room.
    #[serde(default)]
    pub allow_moves: bool,
    /// Stop after this many that fit.
    pub limit: Option<usize>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Addition {
    pub course: String,
    pub moves: Vec<String>,
    pub timetable: Timetable,
}
