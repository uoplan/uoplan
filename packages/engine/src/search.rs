//! Depth-first search over the chosen courses, keeping the best timetables.

use crate::api::Priority;
use crate::options::Choice;
use crate::shape::Shape;
use std::cmp::Reverse;
use std::collections::BinaryHeap;

/// Complete or partial timetables looked at before we settle for what we have.
/// About 50 ms of work.
const MAX_STEPS: u32 = 1_000_000;
/// Ranked timetables kept to choose a varied list from.
const POOL: usize = 400;

/// Smaller is better. The student's priorities come first, then fewer hours
/// spent waiting, then the order of the sections, so ties always break the same way.
type Rank = ([u32; 5], Vec<u16>);

pub struct Found {
    /// For each timetable, the option index taken in each course. Best first.
    pub best: Vec<Vec<u16>>,
    pub total: u32,
    pub stopped: bool,
}

struct Search<'a, 'b> {
    courses: &'b [Vec<Choice<'a>>],
    order: Vec<usize>,
    priorities: &'b [Priority],
    taken: Vec<u16>,
    /// The worst of the best sits on top.
    pool: BinaryHeap<Rank>,
    limit: usize,
    total: u32,
    steps: u32,
}

/// Ranks every clash-free way of combining `courses`.
pub fn best(courses: &[Vec<Choice>], priorities: &[Priority], limit: usize) -> Found {
    // The course with the fewest options first, so dead ends show early.
    let mut order: Vec<usize> = (0..courses.len()).collect();
    order.sort_by_key(|&i| courses[i].len());
    let mut search = Search {
        courses,
        order,
        priorities,
        taken: vec![0; courses.len()],
        pool: BinaryHeap::new(),
        limit: limit.max(1).max(if limit > 1 { POOL } else { 0 }),
        total: 0,
        steps: 0,
    };
    let done = search.run(0, Shape::default());
    let ranked = search
        .pool
        .into_sorted_vec()
        .into_iter()
        .map(|(_, taken)| taken)
        .collect();
    Found {
        best: varied(ranked, limit),
        total: search.total,
        stopped: !done,
    }
}

impl Search<'_, '_> {
    /// Returns false when out of steps.
    fn run(&mut self, depth: usize, shape: Shape) -> bool {
        let Some(&course) = self.order.get(depth) else {
            self.total += 1;
            self.keep(shape);
            return true;
        };
        for (i, option) in self.courses[course].iter().enumerate() {
            self.steps += 1;
            if self.steps > MAX_STEPS {
                return false;
            }
            let clash = self.order[..depth]
                .iter()
                .any(|&c| self.courses[c][usize::from(self.taken[c])].clashes(option));
            if clash {
                continue;
            }
            self.taken[course] = u16::try_from(i).unwrap_or(u16::MAX);
            if !self.run(depth + 1, shape.join(&option.shape)) {
                return false;
            }
        }
        true
    }

    fn keep(&mut self, shape: Shape) {
        let score = self.score(shape);
        if self.pool.len() >= self.limit {
            let worst = self.pool.peek().expect("the pool is full");
            if (&score, &self.taken) >= (&worst.0, &worst.1) {
                return;
            }
            self.pool.pop();
        }
        self.pool.push((score, self.taken.clone()));
    }

    fn score(&self, shape: Shape) -> [u32; 5] {
        let sum = |f: fn(&Choice) -> u32| {
            let total: u32 = self
                .courses
                .iter()
                .zip(&self.taken)
                .map(|(c, &i)| f(&c[usize::from(i)]))
                .sum();
            u32::MAX - total
        };
        let mut score = [0; 5];
        for (slot, p) in score.iter_mut().zip(self.priorities.iter().take(4)) {
            *slot = match p {
                Priority::DaysOff => 7 - shape.days_off(),
                // Half-hour steps, so a few minutes never outweigh the next priority.
                Priority::GoodBreaks => shape.bad_breaks().div_ceil(30),
                Priority::Professors => sum(|c| c.rating),
                Priority::Grades => sum(|c| c.grade),
            };
        }
        score[4] = shape.idle();
        score
    }
}

/// Picks `limit` timetables from a ranked list: the best, then the best that
/// differ from all earlier picks in two courses, then whatever is next in rank.
/// Without this the first pages differ only in one lab.
fn varied(ranked: Vec<Vec<u16>>, limit: usize) -> Vec<Vec<u16>> {
    let courses = ranked.first().map_or(0, Vec::len);
    let needed = if courses > 2 { 2 } else { 1 };
    let mut picked: Vec<Vec<u16>> = Vec::new();
    let mut rest = Vec::new();
    for t in ranked {
        let differs = |p: &Vec<u16>| p.iter().zip(&t).filter(|(a, b)| a != b).count() >= needed;
        if picked.len() < limit && picked.iter().all(differs) {
            picked.push(t);
        } else {
            rest.push(Reverse(t));
        }
    }
    let missing = limit.saturating_sub(picked.len());
    picked.extend(rest.into_iter().take(missing).map(|r| r.0));
    picked
}

/// The option for each course that changes as few of `current` as possible, with
/// `fixed` courses kept. `current[i]` is `None` for a course not placed yet.
pub fn fewest_moves(
    courses: &[Vec<Choice>],
    current: &[Option<usize>],
    fixed: &Choice,
) -> Option<Vec<usize>> {
    // Only options that clear the fixed course matter; the current one comes first.
    let lists: Vec<Vec<usize>> = courses
        .iter()
        .zip(current)
        .map(|(options, now)| {
            let mut list: Vec<usize> = (0..options.len())
                .filter(|&i| !options[i].clashes(fixed))
                .collect();
            list.sort_by_key(|i| Some(*i) != *now);
            list
        })
        .collect();
    let mut steps = 0;
    for allowed in 0..=courses.len() {
        let mut taken = Vec::new();
        if place(courses, current, &lists, allowed, &mut taken, &mut steps) {
            return Some(taken);
        }
    }
    None
}

fn place(
    courses: &[Vec<Choice>],
    current: &[Option<usize>],
    lists: &[Vec<usize>],
    moves: usize,
    taken: &mut Vec<usize>,
    steps: &mut u32,
) -> bool {
    let c = taken.len();
    if c == courses.len() {
        return true;
    }
    for &i in &lists[c] {
        let cost = usize::from(current[c] != Some(i));
        *steps += 1;
        if *steps > MAX_STEPS / 10 {
            return false;
        }
        if cost > moves {
            break; // The current option came first; everything after it is a move.
        }
        if taken
            .iter()
            .enumerate()
            .any(|(o, &j)| courses[o][j].clashes(&courses[c][i]))
        {
            continue;
        }
        taken.push(i);
        if place(courses, current, lists, moves - cost, taken, steps) {
            return true;
        }
        taken.pop();
    }
    false
}
