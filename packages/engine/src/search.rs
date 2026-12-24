//! Depth-first search over the chosen courses, keeping the best timetables.

use crate::api::{Meeting, Priority};
use crate::options::Choice;
use crate::shape::Shape;
use std::cmp::Reverse;
use std::collections::{BTreeMap, BinaryHeap};

/// Partial timetables looked at before we settle for what we have.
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

/// Which options go together, worked out once: for each option, a row of bits with a 1 for
/// every option of a later course that it does not clash with. Going down the search is then
/// an AND of two rows, however many classes there are.
struct Fits {
    /// Courses in search order.
    order: Vec<usize>,
    /// Where each course's bits begin in a row, in words. One longer than `order`.
    starts: Vec<usize>,
    /// Where each course's rows begin.
    first_row: Vec<usize>,
    rows: Vec<u64>,
}

impl Fits {
    fn new(courses: &[Vec<Choice>]) -> Self {
        // The course with the fewest options first, so dead ends show early.
        let mut order: Vec<usize> = (0..courses.len()).collect();
        order.sort_by_key(|&i| courses[i].len());
        let mut starts = vec![0];
        let mut first_row = Vec::new();
        let mut rows = 0;
        for &c in &order {
            starts.push(starts[starts.len() - 1] + courses[c].len().div_ceil(64));
            first_row.push(rows);
            rows += courses[c].len();
        }
        let mut fits = Fits {
            rows: vec![0; rows * starts[order.len()]],
            order,
            starts,
            first_row,
        };
        // Options are made of few different meetings, so those are what gets compared.
        let held: Vec<_> = fits.order.iter().map(|&c| meetings(&courses[c])).collect();
        for (at, own) in held.iter().enumerate() {
            for (later, theirs) in held.iter().enumerate().skip(at + 1) {
                fits.fill(at, own, later, theirs, courses);
            }
        }
        fits
    }

    fn fill(
        &mut self,
        at: usize,
        own: &[(Meeting, Vec<u64>)],
        later: usize,
        theirs: &[(Meeting, Vec<u64>)],
        courses: &[Vec<Choice>],
    ) {
        let bits = self.starts[later]..self.starts[later + 1];
        let count = courses[self.order[at]].len();
        let all = every(courses[self.order[later]].len());
        for option in 0..count {
            self.row_mut(at, option)[bits.clone()].copy_from_slice(&all);
        }
        for (meeting, options) in own {
            let mut clashing = vec![0; bits.len()];
            for (_, with) in theirs.iter().filter(|(m, _)| m.clashes(meeting)) {
                clashing.iter_mut().zip(with).for_each(|(c, w)| *c |= w);
            }
            if clashing.iter().all(|c| *c == 0) {
                continue;
            }
            for option in ones(options) {
                let row = &mut self.row_mut(at, option)[bits.clone()];
                row.iter_mut().zip(&clashing).for_each(|(r, c)| *r &= !c);
            }
        }
    }

    fn width(&self) -> usize {
        self.starts[self.order.len()]
    }

    fn row(&self, at: usize, option: usize) -> &[u64] {
        let from = (self.first_row[at] + option) * self.width();
        &self.rows[from..from + self.width()]
    }

    fn row_mut(&mut self, at: usize, option: usize) -> &mut [u64] {
        let width = self.width();
        let from = (self.first_row[at] + option) * width;
        &mut self.rows[from..from + width]
    }

    /// The options of the `later` courses still open beside those of `row`, or false when
    /// one of them has none left.
    fn narrow(
        &self,
        open: &mut [u64],
        depth: usize,
        row: &[u64],
        mut later: impl Iterator<Item = usize>,
    ) -> bool {
        let (now, next) = open.split_at_mut((depth + 1) * self.width());
        let now = &now[depth * self.width()..];
        later.all(|course| {
            let mut any = 0;
            for w in self.starts[course]..self.starts[course + 1] {
                next[w] = now[w] & row[w];
                any |= next[w];
            }
            any != 0
        })
    }

    /// Room for the open options at each depth; at the first, all of them.
    fn open(&self, courses: &[Vec<Choice>]) -> Vec<u64> {
        let mut open: Vec<u64> = self
            .order
            .iter()
            .flat_map(|&c| every(courses[c].len()))
            .collect();
        open.resize(self.width() * (self.order.len() + 1), 0);
        open
    }
}

/// `count` ones.
fn every(count: usize) -> Vec<u64> {
    let mut words = vec![u64::MAX; count.div_ceil(64)];
    if let Some(last) = words.last_mut().filter(|_| !count.is_multiple_of(64)) {
        *last = (1 << (count % 64)) - 1;
    }
    words
}

/// Where the ones are.
fn ones(words: &[u64]) -> impl Iterator<Item = usize> + '_ {
    words.iter().enumerate().flat_map(|(w, word)| {
        let mut left = *word;
        std::iter::from_fn(move || {
            let bit = (left != 0).then(|| left.trailing_zeros() as usize)?;
            left &= left - 1;
            Some(w * 64 + bit)
        })
    })
}

/// Each different meeting of a course, and which options have it.
fn meetings(options: &[Choice]) -> Vec<(Meeting, Vec<u64>)> {
    let mut found: BTreeMap<Meeting, Vec<u64>> = BTreeMap::new();
    for (i, option) in options.iter().enumerate() {
        for m in &option.meetings {
            let held = found
                .entry(*m)
                .or_insert_with(|| vec![0; options.len().div_ceil(64)]);
            held[i / 64] |= 1 << (i % 64);
        }
    }
    found.into_iter().collect()
}

/// Tells which of some courses fit together, looking at a limited number of partial
/// timetables for all questions.
pub struct Together {
    fits: Fits,
    open: Vec<u64>,
    /// Steps not used yet.
    pub left: u32,
}

impl Together {
    pub fn new(courses: &[Vec<Choice>], steps: u32) -> Self {
        let fits = Fits::new(courses);
        Together {
            open: fits.open(courses),
            fits,
            left: steps,
        }
    }

    /// Whether `courses`, each with an option at least, fit. `None` when out of steps.
    pub fn fit(&mut self, courses: &[usize]) -> Option<bool> {
        let order = self.fits.order.iter().enumerate();
        let wanted: Vec<usize> = order
            .filter(|(_, c)| courses.contains(c))
            .map(|(at, _)| at)
            .collect();
        self.run(&wanted, 0)
    }

    fn run(&mut self, wanted: &[usize], depth: usize) -> Option<bool> {
        let Some((&at, later)) = wanted.split_first() else {
            return Some(true);
        };
        for w in self.fits.starts[at]..self.fits.starts[at + 1] {
            let mut left = self.open[depth * self.fits.width() + w];
            while left != 0 {
                let option = (w - self.fits.starts[at]) * 64 + left.trailing_zeros() as usize;
                left &= left - 1;
                self.left = self.left.checked_sub(1)?;
                let row = self.fits.row(at, option);
                let has_room = self
                    .fits
                    .narrow(&mut self.open, depth, row, later.iter().copied());
                if has_room && self.run(later, depth + 1)? {
                    return Some(true);
                }
            }
        }
        Some(false)
    }
}

struct Search<'a, 'b> {
    courses: &'b [Vec<Choice<'a>>],
    fits: Fits,
    open: Vec<u64>,
    priorities: &'b [Priority],
    taken: Vec<u16>,
    /// The worst of the best sits on top.
    pool: BinaryHeap<Rank>,
    total: u32,
    steps: u32,
}

/// What the courses taken so far add up to.
#[derive(Clone, Copy, Default)]
struct Sum {
    shape: Shape,
    rating: u32,
    grade: u32,
}

/// Ranks every clash-free way of combining `courses`.
pub fn best(courses: &[Vec<Choice>], priorities: &[Priority], limit: usize) -> Found {
    let fits = Fits::new(courses);
    let mut search = Search {
        courses,
        open: fits.open(courses),
        fits,
        priorities,
        taken: vec![0; courses.len()],
        pool: BinaryHeap::new(),
        total: 0,
        steps: 0,
    };
    let done = search.run(0, Sum::default());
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
    fn run(&mut self, at: usize, sum: Sum) -> bool {
        let Some(&course) = self.fits.order.get(at) else {
            self.total += 1;
            self.keep(&sum);
            return true;
        };
        for w in self.fits.starts[at]..self.fits.starts[at + 1] {
            let mut left = self.open[at * self.fits.width() + w];
            while left != 0 {
                let i = (w - self.fits.starts[at]) * 64 + left.trailing_zeros() as usize;
                left &= left - 1;
                self.steps += 1;
                if self.steps > MAX_STEPS {
                    return false;
                }
                let later = at + 1..self.courses.len();
                let row = self.fits.row(at, i);
                if !self.fits.narrow(&mut self.open, at, row, later) {
                    continue;
                }
                self.taken[course] = u16::try_from(i).unwrap_or(u16::MAX);
                let option = &self.courses[course][i];
                let next = Sum {
                    shape: sum.shape.join(&option.shape),
                    rating: sum.rating + option.rating,
                    grade: sum.grade + option.grade,
                };
                if !self.run(at + 1, next) {
                    return false;
                }
            }
        }
        true
    }

    fn keep(&mut self, sum: &Sum) {
        let is_full = self.pool.len() >= POOL;
        let worst = self.pool.peek().filter(|_| is_full);
        let Some(score) = self.score(sum, worst.map(|w| &w.0)) else {
            return;
        };
        if worst.is_some_and(|w| (&score, &self.taken) >= (&w.0, &w.1)) {
            return;
        }
        if is_full {
            self.pool.pop();
        }
        self.pool.push((score, self.taken.clone()));
    }

    /// `None` as soon as it is worse than `worst`.
    fn score(&self, sum: &Sum, worst: Option<&[u32; 5]>) -> Option<[u32; 5]> {
        let mut score = [0; 5];
        let mut is_tied = worst.is_some();
        for i in 0..5 {
            score[i] = match self.priorities.get(i).filter(|_| i < 4) {
                Some(Priority::DaysOff) => 7 - sum.shape.days_off(),
                // Half-hour steps, so a few minutes never outweigh the next priority.
                Some(Priority::GoodBreaks) => sum.shape.bad_breaks().div_ceil(30),
                Some(Priority::Professors) => u32::MAX - sum.rating,
                Some(Priority::Grades) => u32::MAX - sum.grade,
                None if i == 4 => sum.shape.idle(),
                None => 0,
            };
            if let Some(worst) = worst.filter(|_| is_tied) {
                if score[i] > worst[i] {
                    return None;
                }
                is_tied = score[i] == worst[i];
            }
        }
        Some(score)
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
