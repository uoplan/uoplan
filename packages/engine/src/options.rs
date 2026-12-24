//! Turns a course's sections into the distinct ways of taking it.

use crate::api::{Block, CourseData, Meeting, Place, Priority, Rule, SectionData, Status, Wishes};
use crate::shape::Shape;
use std::collections::{BTreeSet, HashMap, HashSet};

/// Ways of taking one course that we keep. The busiest real course has a few
/// hundred; the cap only guards against broken data.
const MAX_OPTIONS: usize = 4096;

/// One way of taking a course: a section of each type it needs.
#[derive(Debug, Clone)]
pub struct Choice<'a> {
    pub sections: Vec<&'a SectionData>,
    pub meetings: Vec<Meeting>,
    pub shape: Shape,
    pub rating: u32,
    pub grade: u32,
}

impl Choice<'_> {
    pub fn clashes(&self, other: &Choice) -> bool {
        self.shape.may_clash(&other.shape)
            && self
                .meetings
                .iter()
                .any(|a| other.meetings.iter().any(|b| a.clashes(b)))
    }
}

/// The student's rules, minus an optional one we are testing without.
pub struct Rules<'a> {
    wishes: &'a Wishes,
    without: Option<Rule>,
}

impl<'a> Rules<'a> {
    pub fn new(wishes: &'a Wishes) -> Self {
        Rules {
            wishes,
            without: None,
        }
    }

    pub fn without(wishes: &'a Wishes, rule: Rule) -> Self {
        Rules {
            wishes,
            without: Some(rule),
        }
    }

    fn on(&self, rule: Rule) -> bool {
        self.without != Some(rule)
    }

    /// Which of two ways with the same class times is the better one: what the student
    /// ranks higher counts first.
    fn quality(&self, choice: &Choice) -> (u32, u32) {
        let place = |p| {
            self.wishes
                .priorities
                .iter()
                .position(|x| *x == p)
                .unwrap_or(9)
        };
        if place(Priority::Grades) < place(Priority::Professors) {
            (choice.grade, choice.rating)
        } else {
            (choice.rating, choice.grade)
        }
    }

    pub fn meeting_ok(&self, m: &Meeting) -> bool {
        let w = self.wishes;
        let blocked = |b: &Block| b.day == m.day && m.start < b.end && b.start < m.end;
        !(self.on(Rule::Earliest) && w.earliest.is_some_and(|t| m.start < t)
            || self.on(Rule::Latest) && w.latest.is_some_and(|t| m.end > t)
            || self.on(Rule::DaysOff) && w.days_off.contains(&m.day)
            || self.on(Rule::Blocked) && w.blocked.iter().any(blocked))
    }

    fn section_ok(&self, course: &str, s: &SectionData) -> bool {
        let w = self.wishes;
        if self.on(Rule::Pins) {
            if let Some(id) = w.pins.get(course).and_then(|p| p.get(&s.kind)) {
                // A pinned section is kept whatever the other rules say about seats.
                return *id == s.id && s.meetings.iter().all(|m| self.meeting_ok(m));
            }
        }
        let status_ok = match s.status {
            None | Some(Status::Waitlist) => true,
            Some(Status::Full) => w.include_full || !self.on(Rule::IncludeFull),
            Some(Status::Closed) => false,
        };
        let online = |s: &SectionData| match s.meetings.as_slice() {
            [] => s.online,
            meetings => meetings.iter().all(|m| m.online),
        };
        let place_ok = match w.place.filter(|_| self.on(Rule::Place)) {
            None => true,
            Some(Place::Online) => online(s),
            Some(Place::Campus) => !online(s),
        };
        status_ok && place_ok && s.meetings.iter().all(|m| self.meeting_ok(m))
    }
}

/// Every way of taking `course` that follows `rules`, one per set of class
/// times. Where several sections share the same times, the best one stands for all
/// of them.
pub fn choices<'a>(course: &'a CourseData, rules: &Rules) -> Vec<Choice<'a>> {
    let mut found: Vec<Choice> = Vec::new();
    let mut by_times: HashMap<Vec<Meeting>, usize> = HashMap::new();
    for choice in all_choices(course, rules) {
        if let Some(&i) = by_times.get(&choice.meetings) {
            if rules.quality(&choice) > rules.quality(&found[i]) {
                found[i] = choice;
            }
        } else {
            by_times.insert(choice.meetings.clone(), found.len());
            found.push(choice);
        }
    }
    found
}

/// Like [`choices`], but keeps every section even when two share their times.
pub fn all_choices<'a>(course: &'a CourseData, rules: &Rules) -> Vec<Choice<'a>> {
    let mut kinds: Vec<&str> = Vec::new();
    let mut groups: BTreeSet<Option<u32>> = BTreeSet::new();
    for s in &course.sections {
        if !kinds.contains(&s.kind.as_str()) {
            kinds.push(&s.kind);
        }
        groups.extend(s.groups.iter().map(|g| Some(*g)));
    }
    if groups.is_empty() {
        groups.insert(None);
    }

    let mut found: Vec<Choice> = Vec::new();
    let mut seen: HashSet<Vec<*const SectionData>> = HashSet::new();
    for group in groups {
        let mut lists: Vec<Vec<&SectionData>> = Vec::new();
        for kind in &kinds {
            let of_kind = || course.sections.iter().filter(|s| s.kind == *kind);
            let mut list: Vec<_> = of_kind()
                .filter(|s| group.is_some_and(|g| s.groups.contains(&g)))
                .collect();
            if list.is_empty() {
                list = of_kind().filter(|s| s.groups.is_empty()).collect();
            }
            // A type that only other lecture groups have is not needed here.
            if !list.is_empty() {
                list.retain(|s| rules.section_ok(&course.code, s));
                lists.push(list);
            }
        }
        if !lists.is_empty() {
            combine(&lists, &mut Vec::new(), &mut |sections| {
                // Two lecture groups can share a lab that belongs to neither.
                let key = sections.iter().map(|s| std::ptr::from_ref(*s)).collect();
                if found.len() < MAX_OPTIONS && seen.insert(key) {
                    found.push(build(sections));
                }
            });
        }
    }
    found
}

fn combine<'a>(
    lists: &[Vec<&'a SectionData>],
    picked: &mut Vec<&'a SectionData>,
    out: &mut dyn FnMut(&[&'a SectionData]),
) {
    let Some(list) = lists.get(picked.len()) else {
        return out(picked);
    };
    for s in list {
        let fits = picked
            .iter()
            .flat_map(|p| &p.meetings)
            .all(|a| s.meetings.iter().all(|b| !a.clashes(b)));
        if fits {
            picked.push(s);
            combine(lists, picked, out);
            picked.pop();
        }
    }
}

fn build<'a>(sections: &[&'a SectionData]) -> Choice<'a> {
    let mut meetings: Vec<Meeting> = sections
        .iter()
        .flat_map(|s| s.meetings.iter().copied())
        .collect();
    meetings.sort_unstable();
    let shape = Shape::new(&meetings);
    // The first type is the lecture, whose instructor and grades matter most.
    let best = |f: fn(&SectionData) -> Option<u32>| sections.iter().find_map(|s| f(s)).unwrap_or(0);
    Choice {
        sections: sections.to_vec(),
        meetings,
        shape,
        rating: best(|s| s.rating),
        grade: best(|s| s.grade),
    }
}
