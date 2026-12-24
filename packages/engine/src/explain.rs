//! Why nothing fits, and the smallest changes that would help.

use crate::api::{Block, Conflict, CourseData, Problem, Rule, Wishes};
use crate::options::{choices, Choice, Rules};
use crate::search::Together;

const RULES: [Rule; 7] = [
    Rule::Earliest,
    Rule::Latest,
    Rule::DaysOff,
    Rule::Blocked,
    Rule::Place,
    Rule::IncludeFull,
    Rule::Pins,
];

/// Ways out offered of each kind. More would only make it harder to choose.
const OFFERED: usize = 8;
/// Partial timetables looked at for each question, so that a hopeless wish of many
/// courses is still answered at once. Whatever is not certain by then is left out.
const MAX_STEPS: u32 = 500_000;

/// `courses` are the known ones of `wishes`, each with its `options`; `unknown` the others.
pub fn explain(
    wishes: &Wishes,
    courses: &[&CourseData],
    options: &[Vec<Choice>],
    unknown: Vec<String>,
) -> Problem {
    let code = |i: &usize| courses[*i].code.clone();
    let all = 0..courses.len();
    let (offered, absent): (Vec<usize>, Vec<usize>) =
        all.partition(|i| !courses[*i].sections.is_empty());
    let (possible, ruled_out): (Vec<usize>, Vec<usize>) =
        offered.iter().partition(|i| !options[**i].is_empty());

    let mut together = Together::new(options, MAX_STEPS);
    let mut stuck: Vec<Vec<usize>> = ruled_out.iter().map(|i| vec![*i]).collect();
    stuck.extend(smallest(&possible, 2, &mut |some| {
        together.fit(some) == Some(false)
    }));
    let conflicts = stuck
        .iter()
        .map(|group| Conflict {
            courses: group.iter().map(code).collect(),
            rules: ways_out(wishes, courses, group)
                .into_iter()
                .next()
                .unwrap_or_default(),
            at: match group[..] {
                [a, b] => always_at(&options[a], &options[b]),
                _ => None,
            },
        })
        .collect();

    // The course added last comes first: it is what made this a problem.
    let latest: Vec<usize> = possible.iter().rev().copied().collect();
    let mut together = Together::new(options, MAX_STEPS);
    let remove = smallest(&latest, 0, &mut |gone| {
        let rest: Vec<usize> = possible
            .iter()
            .filter(|i| !gone.contains(i))
            .copied()
            .collect();
        !rest.is_empty() && together.fit(&rest) == Some(true)
    });
    let must_go = |gone: Vec<usize>| {
        let known = (0..courses.len()).filter(|i| !possible.contains(i) || gone.contains(i));
        known.map(|i| code(&i)).chain(unknown.clone()).collect()
    };
    let remove = remove.into_iter().map(must_go).collect();

    Problem {
        missing: absent.iter().map(code).chain(unknown.clone()).collect(),
        // When the offered courses fit already, a missing one is the only problem.
        drop: if stuck.is_empty() {
            Vec::new()
        } else {
            ways_out(wishes, courses, &offered)
        },
        conflicts,
        remove,
    }
}

/// The smallest sets of rules without which the courses of `group` fit together.
fn ways_out(wishes: &Wishes, courses: &[&CourseData], group: &[usize]) -> Vec<Vec<Rule>> {
    let used: Vec<Rule> = RULES
        .into_iter()
        .filter(|rule| match rule {
            Rule::Earliest => wishes.earliest.is_some(),
            Rule::Latest => wishes.latest.is_some(),
            Rule::DaysOff => !wishes.days_off.is_empty(),
            Rule::Blocked => !wishes.blocked.is_empty(),
            Rule::Place => wishes.place.is_some(),
            Rule::IncludeFull => !wishes.include_full,
            Rule::Pins => !wishes.pins.is_empty(),
        })
        .collect();
    let everyone: Vec<usize> = (0..group.len()).collect();
    let mut left = MAX_STEPS;
    let mut fits = |without: &[Rule]| {
        let rules = Rules::without(wishes, without);
        let options: Vec<Vec<Choice>> =
            group.iter().map(|i| choices(courses[*i], &rules)).collect();
        if options.iter().any(Vec::is_empty) {
            return false;
        }
        let mut together = Together::new(&options, left);
        let fits = together.fit(&everyone) == Some(true);
        left = together.left;
        fits
    };
    // Fewer rules leave more room, but a closed section is only there while it is pinned.
    let unpinned: Vec<Rule> = used.iter().filter(|r| **r != Rule::Pins).copied().collect();
    if !fits(&used) && !fits(&unpinned) {
        return Vec::new();
    }
    let all: Vec<usize> = (0..used.len()).collect();
    let rules = |some: &[usize]| some.iter().map(|i| used[*i]).collect::<Vec<Rule>>();
    smallest(&all, 1, &mut |some| fits(&rules(some)))
        .iter()
        .map(|some| rules(some))
        .collect()
}

/// The sets of `items` that `is_right`, of the smallest size of at least `from` that has any.
/// Not generic, or the engine would hold this several times.
fn smallest(
    items: &[usize],
    from: usize,
    is_right: &mut dyn FnMut(&[usize]) -> bool,
) -> Vec<Vec<usize>> {
    fn grow(
        items: &[usize],
        size: usize,
        picked: &mut Vec<usize>,
        found: &mut Vec<Vec<usize>>,
        is_right: &mut dyn FnMut(&[usize]) -> bool,
    ) {
        if picked.len() == size {
            if found.len() < OFFERED && is_right(picked) {
                found.push(picked.clone());
            }
            return;
        }
        for (i, item) in items.iter().enumerate() {
            picked.push(*item);
            grow(&items[i + 1..], size, picked, found, is_right);
            picked.pop();
        }
    }
    let mut found = Vec::new();
    for size in from..=items.len() {
        grow(items, size, &mut Vec::new(), &mut found, is_right);
        if !found.is_empty() {
            break;
        }
    }
    found
}

/// A time that every way of taking either course has a class in, if there is one.
fn always_at(a: &[Choice], b: &[Choice]) -> Option<Block> {
    let (first, second) = (a.first()?, b.first()?);
    let pairs = first
        .meetings
        .iter()
        .flat_map(|x| second.meetings.iter().map(move |y| (x, y)));
    pairs.filter(|(x, y)| x.clashes(y)).find_map(|(x, y)| {
        let (start, end) = (x.start.max(y.start), x.end.min(y.end));
        let weeks = x.weeks & y.weeks;
        let has_it = |choice: &Choice| {
            choice.meetings.iter().any(|m| {
                m.day == x.day && m.start <= start && m.end >= end && m.weeks & weeks == weeks
            })
        };
        a.iter().chain(b).all(has_it).then_some(Block {
            day: x.day,
            start,
            end,
        })
    })
}
