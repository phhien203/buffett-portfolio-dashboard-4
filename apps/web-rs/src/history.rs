//! Geometry of the stacked sector-share chart.

use crate::d3::area;
use crate::model::History;

#[derive(Clone, Debug, PartialEq)]
pub struct HistoryLayout {
    pub width: f64,
    pub height: f64,
    pub step: f64,
    /// Share gridlines.
    pub ticks: Vec<f64>,
    /// Labeled quarters as `(index, year)`.
    pub years: Vec<(usize, i32)>,
    /// One path per sector, bottom layer first.
    pub bands: Vec<String>,
    /// Cumulative `(from, to)` shares by sector, then quarter.
    shares: Vec<Vec<(f64, f64)>>,
    quarters: usize,
}

impl HistoryLayout {
    pub const LEFT: f64 = 42.0;
    pub const RIGHT: f64 = 17.0;
    pub const TOP: f64 = 10.0;
    const BOTTOM: f64 = 25.0;

    pub fn new(history: &History, (width, height): (f64, f64)) -> Self {
        let plot_width = width - Self::LEFT - Self::RIGHT;
        let plot_height = height - Self::TOP - Self::BOTTOM;
        let n = history.quarters.len();
        let mut stacked = vec![0.0; n];
        let sums: Vec<f64> = history
            .quarters
            .iter()
            .map(|q| {
                let value = |code| q.values.get(code).copied().unwrap_or(0.0);
                history.sectors.iter().map(|s| value(&s.code)).sum()
            })
            .collect();
        let shares: Vec<Vec<(f64, f64)>> = history
            .sectors
            .iter()
            .map(|sector| {
                history
                    .quarters
                    .iter()
                    .enumerate()
                    .map(|(i, q)| {
                        let value = q.values.get(&sector.code).copied().unwrap_or(0.0);
                        let from = stacked[i];
                        if sums[i] != 0.0 {
                            stacked[i] += value / sums[i];
                        }
                        (from, stacked[i])
                    })
                    .collect()
            })
            .collect();
        let years: Vec<(usize, i32)> = history
            .quarters
            .iter()
            .enumerate()
            .filter(|(i, q)| *i == 0 || q.date.get(5..7) == Some("03"))
            .filter_map(|(i, q)| Some((i, q.date.get(..4)?.parse().ok()?)))
            .collect();
        let year_step = ((years.len() as f64 * 48.0 / plot_width).ceil() as i32).max(1);
        let mut layout = Self {
            width,
            height,
            step: if n > 1 {
                plot_width / (n - 1) as f64
            } else {
                plot_width
            },
            ticks: if plot_height < 56.0 {
                vec![0.0, 0.5, 1.0]
            } else {
                vec![0.0, 0.25, 0.5, 0.75, 1.0]
            },
            years: years
                .into_iter()
                .filter(|(_, year)| year % year_step == 0)
                .collect(),
            bands: Vec::new(),
            shares,
            quarters: n,
        };
        layout.bands = layout
            .shares
            .iter()
            .map(|band| {
                let points: Vec<_> = band
                    .iter()
                    .enumerate()
                    .map(|(i, (from, to))| (layout.x(i), layout.y(*from), layout.y(*to)))
                    .collect();
                area(&points)
            })
            .collect();
        layout
    }

    pub fn plot_height(&self) -> f64 {
        self.height - Self::TOP - Self::BOTTOM
    }

    pub fn x(&self, index: usize) -> f64 {
        if self.quarters > 1 {
            Self::LEFT + index as f64 * self.step
        } else {
            Self::LEFT + self.step / 2.0
        }
    }

    pub fn y(&self, share: f64) -> f64 {
        Self::TOP + self.plot_height() * (1.0 - share)
    }

    /// The quarter and the sector's index under a point in chart units.
    pub fn hit(&self, x: f64, y: f64) -> (usize, Option<usize>) {
        let index = ((x - Self::LEFT) / self.step + 0.5).floor().max(0.0) as usize;
        let index = index.min(self.quarters.saturating_sub(1));
        let share = (Self::TOP + self.plot_height() - y) / self.plot_height();
        let sector = self.shares.iter().position(|band| {
            band.get(index)
                .is_some_and(|(from, to)| share >= *from && share < *to)
        });
        (index, sector)
    }
}
