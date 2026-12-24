//! What a week looks like: which days have classes and where the gaps are.
//! A day is a row of 10-minute slots held in a `u128`, so joining two courses is
//! a handful of ORs.

use crate::api::Meeting;

pub const WEEKDAYS: usize = 7;
const SLOT: u16 = 10;
/// 06:00. Earlier classes count as starting here; nothing real does.
const FIRST: u16 = 6 * 60;
/// Meetings held in fewer weeks than this (a one-off workshop) do not shape the
/// usual week.
const REGULAR_WEEKS: u32 = 3;

/// A break of at least this long is a real rest.
const REST: u32 = 30 / SLOT as u32;
/// Longest pleasant gap between classes.
const LONG_GAP: u32 = 120 / SLOT as u32;
/// Longest pleasant run without a rest.
const LONG_RUN: u32 = 240 / SLOT as u32;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Shape {
    /// Regular classes, for scoring.
    days: [u128; WEEKDAYS],
    /// Days with any meeting at all, for the quick clash check.
    any: u8,
}

fn slots(m: &Meeting) -> u128 {
    let at = |t: u16| u32::from(t.saturating_sub(FIRST)).min(127 * u32::from(SLOT));
    let from = at(m.start) / u32::from(SLOT);
    let to = at(m.end).div_ceil(u32::from(SLOT)).max(from + 1);
    let below = |n: u32| {
        if n >= 128 {
            u128::MAX
        } else {
            (1u128 << n) - 1
        }
    };
    below(to) & !below(from)
}

impl Shape {
    pub fn new(meetings: &[Meeting]) -> Self {
        let mut shape = Shape::default();
        for m in meetings {
            shape.any |= 1 << m.day;
            if m.weeks.count_ones() >= REGULAR_WEEKS {
                shape.days[usize::from(m.day)] |= slots(m);
            }
        }
        shape
    }

    pub fn may_clash(&self, other: &Shape) -> bool {
        self.any & other.any != 0
    }

    #[must_use]
    pub fn join(&self, other: &Shape) -> Shape {
        let mut out = *self;
        for (a, b) in out.days.iter_mut().zip(other.days) {
            *a |= b;
        }
        out.any |= other.any;
        out
    }

    /// Weekdays (Monday to Friday) without regular classes.
    pub fn days_off(&self) -> u32 {
        self.days[..5].iter().map(|d| u32::from(*d == 0)).sum()
    }

    /// Minutes between the first and last class of each day not spent in class.
    pub fn idle(&self) -> u32 {
        self.days
            .iter()
            .map(|d| u32::from(SLOT) * (span(*d) - d.count_ones()))
            .sum()
    }

    /// How unpleasant the breaks are: minutes of gap past two hours, plus minutes
    /// of class past four hours without a half-hour rest. Zero is ideal.
    pub fn bad_breaks(&self) -> u32 {
        self.days
            .iter()
            .map(|d| u32::from(SLOT) * bad_slots(*d))
            .sum()
    }
}

fn span(day: u128) -> u32 {
    if day == 0 {
        0
    } else {
        128 - day.leading_zeros() - day.trailing_zeros()
    }
}

fn bad_slots(mut day: u128) -> u32 {
    let mut bad = 0;
    let mut run = 0;
    while day != 0 {
        day >>= day.trailing_zeros();
        let class = day.trailing_ones();
        day = day.checked_shr(class).unwrap_or(0);
        run += class;
        if day == 0 {
            break;
        }
        let gap = day.trailing_zeros();
        if gap >= REST {
            bad += run.saturating_sub(LONG_RUN) + gap.saturating_sub(LONG_GAP);
            run = 0;
        } else {
            run += gap;
        }
    }
    bad + run.saturating_sub(LONG_RUN)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(day: u8, from: u16, to: u16) -> Meeting {
        Meeting {
            day,
            start: from * 60,
            end: to * 60,
            weeks: 0xFFF,
            online: false,
        }
    }

    #[test]
    fn counts_days_off_and_idle_time() {
        let s = Shape::new(&[at(0, 9, 10), at(0, 12, 13), at(3, 9, 12)]);
        assert_eq!((s.days_off(), s.idle()), (3, 120));
    }

    #[test]
    fn a_one_off_meeting_does_not_use_up_a_day() {
        let workshop = Meeting {
            weeks: 1,
            ..at(4, 9, 17)
        };
        assert_eq!(Shape::new(&[workshop]).days_off(), 5);
    }

    #[test]
    fn long_gaps_and_long_runs_are_bad() {
        assert_eq!(Shape::new(&[at(0, 9, 11), at(0, 12, 14)]).bad_breaks(), 0);
        assert_eq!(Shape::new(&[at(0, 9, 10), at(0, 15, 16)]).bad_breaks(), 180);
        assert_eq!(Shape::new(&[at(0, 9, 12), at(0, 12, 15)]).bad_breaks(), 120);
    }

    #[test]
    fn a_full_day_does_not_overflow() {
        let s = Shape::new(&[Meeting {
            day: 0,
            start: 0,
            end: 1440,
            weeks: !0,
            online: false,
        }]);
        assert!(s.bad_breaks() > 0 && s.idle() == 0);
    }
}
