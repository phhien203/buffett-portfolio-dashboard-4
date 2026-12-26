//! Simulated portfolio returns compared with SPY.

use chrono::{Datelike, Days, Months, NaiveDate};
use std::collections::BTreeMap;

use crate::d3::{bisect_center, line, nice, ticks};
use crate::model::{Point, SessionReturns};

pub const PERIODS: [&str; 7] = ["1M", "3M", "6M", "YTD", "1Y", "3Y", "5Y"];

const DAY_MS: f64 = 86_400_000.0;

/// Milliseconds since the Unix epoch for a `YYYY-MM-DD` date.
fn epoch_ms(date: &str) -> Option<f64> {
    let date: NaiveDate = date.parse().ok()?;
    Some(f64::from(date.to_epoch_days()) * DAY_MS)
}

fn from_epoch_ms(ms: f64) -> Option<NaiveDate> {
    NaiveDate::from_epoch_days((ms / DAY_MS).floor() as i32)
}

/// Applies IEX returns to the last adjusted close, never to a prior estimate.
/// Returns `None` when the session does not extend the history.
pub fn session_point(
    points: &[Point],
    weights: &BTreeMap<String, f64>,
    session: Option<&SessionReturns>,
) -> Option<Point> {
    let last = points.last()?;
    let session = session?;
    if session.previous != last.date || session.date <= last.date {
        return None;
    }
    let spy = session.changes.get("SPY")?;
    let moves: Vec<f64> = weights
        .iter()
        .filter_map(|(symbol, weight)| Some(weight * session.changes.get(symbol)?))
        .collect();
    if moves.is_empty() {
        return None;
    }
    Some(Point {
        date: session.date.clone(),
        portfolio: last.portfolio * (1.0 + moves.iter().sum::<f64>()),
        spy: last.spy * (1.0 + spy),
    })
}

/// The date whose close a period starts from.
fn cutoff(last: &str, period: &str) -> Option<String> {
    let last: NaiveDate = last.parse().ok()?;
    let start = if period == "YTD" {
        NaiveDate::from_ymd_opt(last.year() - 1, 12, 31)?
    } else {
        let count: u32 = period.get(..period.len() - 1)?.parse().ok()?;
        let months = if period.ends_with('Y') {
            count * 12
        } else {
            count
        };
        // Clamps to the end of shorter months.
        last.checked_sub_months(Months::new(months))?
    };
    Some(start.to_string())
}

/// Cumulative returns since the last close at or before the period's start.
pub fn returns_for(points: &[Point], period: &str) -> Vec<Point> {
    let Some(cutoff) = points.last().and_then(|p| cutoff(&p.date, period)) else {
        return Vec::new();
    };
    let first = points.iter().rposition(|p| p.date <= cutoff).unwrap_or(0);
    let base = &points[first];
    points[first..]
        .iter()
        .map(|p| Point {
            date: p.date.clone(),
            portfolio: p.portfolio / base.portfolio - 1.0,
            spy: p.spy / base.spy - 1.0,
        })
        .collect()
}

/// Chart geometry in percent of the plot's width and height.
#[derive(Clone, Debug, PartialEq)]
pub struct PerformanceLayout {
    dates: Vec<f64>,
    low: f64,
    high: f64,
    pub portfolio: String,
    pub spy: String,
}

impl PerformanceLayout {
    pub fn new(points: &[Point]) -> Option<Self> {
        let dates = points
            .iter()
            .map(|p| epoch_ms(&p.date))
            .collect::<Option<Vec<_>>>()?;
        if dates.first()? == dates.last()? {
            return None;
        }
        let values = points.iter().flat_map(|p| [p.portfolio, p.spy]);
        let low = values.clone().fold(f64::INFINITY, f64::min);
        let high = values.fold(f64::NEG_INFINITY, f64::max);
        let (low, high) = if low == high {
            (low - 0.01, high + 0.01)
        } else {
            (low, high)
        };
        let (low, high) = nice(low, high, 5);
        let mut layout = Self {
            dates,
            low,
            high,
            portfolio: String::new(),
            spy: String::new(),
        };
        let path = |value: fn(&Point) -> f64| {
            line(
                points
                    .iter()
                    .enumerate()
                    .map(|(i, p)| (layout.x(i), layout.y(value(p)))),
            )
        };
        let (portfolio, spy) = (path(|p| p.portfolio), path(|p| p.spy));
        layout.portfolio = portfolio;
        layout.spy = spy;
        Some(layout)
    }

    fn start(&self) -> f64 {
        self.dates[0]
    }

    fn span(&self) -> f64 {
        self.dates[self.dates.len() - 1] - self.start()
    }

    /// Horizontal position of a session.
    pub fn x(&self, index: usize) -> f64 {
        let date = self.dates[index.min(self.dates.len() - 1)];
        (date - self.start()) / self.span() * 100.0
    }

    /// Vertical position of a return, from the top.
    pub fn y(&self, value: f64) -> f64 {
        100.0 - (value - self.low) / (self.high - self.low) * 100.0
    }

    /// Index of the session nearest to a horizontal position.
    pub fn nearest(&self, position: f64) -> usize {
        let ms = (self.start() + self.span() * position / 100.0).trunc();
        bisect_center(&self.dates, ms)
    }

    /// Sessions to label when the axis is split into `count` parts.
    pub fn labeled_sessions(&self, count: usize) -> Vec<usize> {
        let mut labels: Vec<usize> = (0..=count)
            .map(|i| self.nearest(100.0 * i as f64 / count as f64))
            .collect();
        labels.dedup();
        labels
    }

    pub fn ticks(&self, count: usize) -> Vec<f64> {
        ticks(self.low, self.high, count)
    }

    /// A session's date like `Mar 5, 26`.
    pub fn date_label(&self, index: usize) -> String {
        from_epoch_ms(self.dates[index])
            .map_or_else(String::new, |d| d.format("%b %-d, %y").to_string())
    }
}

/// How long to wait before the session's official closes can be loaded, in
/// milliseconds from `now`.
pub fn until_final_close(session: &str, now: f64) -> Option<f64> {
    let ready = epoch_ms(session)? + 21.5 * 3_600_000.0;
    Some((ready - now).max(0.0))
}

/// Whether a response is a usable price history.
pub fn is_valid(points: &[Point]) -> bool {
    points.len() >= 2
        && points
            .iter()
            .all(|p| epoch_ms(&p.date).is_some() && p.portfolio > 0.0 && p.spy > 0.0)
}

/// `end` minus five years, rolling Feb 29 over to Mar 1.
pub fn five_years_before(end: NaiveDate) -> Option<NaiveDate> {
    let year = end.year() - 5;
    NaiveDate::from_ymd_opt(year, end.month(), end.day())
        .or_else(|| NaiveDate::from_ymd_opt(year, 2, 28)?.checked_add_days(Days::new(1)))
}
