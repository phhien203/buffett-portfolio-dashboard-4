//! Data shared by the server and the browser.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Company {
    pub name: String,
    pub value: f64,
}

/// A sector of the reported portfolio and its companies, largest first.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Industry {
    pub code: String,
    pub name: String,
    pub value: f64,
    pub companies: Vec<Company>,
}

/// One reporting quarter, ready to display.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Dashboard {
    pub id: String,
    pub date: String,
    pub filed: String,
    /// Page of the original SEC filing.
    pub report_url: String,
    /// Where the holdings were read from.
    pub source: String,
    pub industries: Vec<Industry>,
    /// Every available quarter, newest first.
    pub dates: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Sector {
    pub code: String,
    pub name: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct HistoryQuarter {
    pub date: String,
    pub total: f64,
    pub values: BTreeMap<String, f64>,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct History {
    /// Bottom layer first: largest sector in the latest quarter.
    pub sectors: Vec<Sector>,
    /// Oldest quarter first.
    pub quarters: Vec<HistoryQuarter>,
    /// Quarters that could not be loaded.
    pub missing: usize,
}

/// Closing values, or returns since the start of a period.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Point {
    pub date: String,
    pub portfolio: f64,
    pub spy: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PerformanceHistory {
    pub points: Vec<Point>,
    pub max_cash: f64,
    #[serde(default)]
    pub weights: BTreeMap<String, f64>,
}

/// Price changes from the previous close, by ticker.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct SessionReturns {
    pub date: String,
    pub previous: String,
    pub changes: BTreeMap<String, f64>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Mover {
    pub name: String,
    pub code: String,
    pub value: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Movers {
    pub change: f64,
    pub ratio: f64,
    pub movers: Vec<Mover>,
    pub session: String,
    pub covered: usize,
    pub count: usize,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketResult {
    #[serde(flatten)]
    pub movers: Movers,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub session_returns: Option<SessionReturns>,
    pub updated: String,
    /// Quarter end of the holdings used.
    pub report: String,
    pub open: bool,
    /// A duration, so the browser does not need a synchronized clock.
    pub refresh_after_ms: f64,
}

pub const REFRESH_INTERVAL_MS: i64 = 60_000;

/// Sector codes and names in palette order.
pub const SECTORS: [(&str, &str, &str); 8] = [
    ("financials", "Financials", "#14665e"),
    ("technology", "Technology", "#d78a42"),
    ("staples", "Consumer staples", "#4d7197"),
    ("discretionary", "Consumer discretionary", "#944f66"),
    ("energy", "Energy and utilities", "#7e8849"),
    ("health", "Health care", "#826bb0"),
    ("media", "Communications and media", "#388b9e"),
    ("industrials", "Industrials and materials", "#b06143"),
];

/// A fixed color per sector, so a sector looks the same in every quarter and
/// chart. Unclassified holdings are gray.
pub fn sector_color(code: &str) -> &'static str {
    SECTORS
        .iter()
        .find(|(c, ..)| *c == code)
        .map_or("#7a7f87", |(.., color)| color)
}

/// Tints a `#rrggbb` color toward white. `weight` runs from 0 (lightest) to 1
/// (darkest), so heavier holdings read darker.
pub fn shade(hex: &str, weight: f64) -> String {
    // Square root spreads out the many small holdings next to one giant one.
    let strength = 0.28 + 0.62 * weight.clamp(0.0, 1.0).sqrt();
    let channel = |at: usize| {
        let c = hex
            .get(at..at + 2)
            .and_then(|h| u8::from_str_radix(h, 16).ok())
            .unwrap_or(0);
        (255.0 + (f64::from(c) - 255.0) * strength).round() as u8
    };
    format!("#{:02x}{:02x}{:02x}", channel(1), channel(3), channel(5))
}

/// One shade per company, weighted by its value against the largest.
pub fn company_shades(color: &str, companies: &[Company]) -> Vec<String> {
    let largest = companies.iter().map(|c| c.value).fold(0.0, f64::max);
    companies
        .iter()
        .map(|c| {
            shade(
                color,
                if largest > 0.0 {
                    c.value / largest
                } else {
                    0.0
                },
            )
        })
        .collect()
}

/// `2025-09-30` as `Q3 2025`.
pub fn quarter_label(date: &str) -> String {
    let month: u32 = date.get(5..7).and_then(|m| m.parse().ok()).unwrap_or(0);
    format!("Q{} {}", month.div_ceil(3), date.get(..4).unwrap_or(""))
}
