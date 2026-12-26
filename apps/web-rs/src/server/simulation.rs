//! Simulates a portfolio that follows Berkshire's reported weights.

use std::collections::{BTreeMap, HashMap};

use super::Error;
use crate::model::{PerformanceHistory, Point};

pub struct Allocation {
    pub filed: String,
    /// Ticker and reported value.
    pub rows: Vec<(String, f64)>,
}

/// Closing prices by ticker, then date.
pub type Prices = HashMap<String, BTreeMap<String, f64>>;

struct Position<'a> {
    ticker: &'a str,
    units: f64,
    price: f64,
}

/// Each new filing replaces the weights after the first subsequent close.
/// Unpriced allocations stay in cash; missing daily prices carry forward.
pub fn simulate(reports: &[Allocation], prices: &Prices) -> Result<PerformanceHistory, Error> {
    let benchmark = prices
        .get("SPY")
        .filter(|series| !series.is_empty())
        .ok_or("Missing SPY history")?;
    let price_of = |ticker: &str, date: &str| prices.get(ticker)?.get(date).copied();
    let mut points: Vec<Point> = Vec::new();
    let mut positions: Vec<Position> = Vec::new();
    let mut cash = 1.0;
    let mut max_cash: f64 = 0.0;
    let mut upcoming = reports.iter().peekable();
    let mut started = false;
    for (date, spy) in benchmark {
        let mut portfolio = cash;
        for position in &mut positions {
            position.price = price_of(position.ticker, date).unwrap_or(position.price);
            portfolio += position.units * position.price;
        }
        if let Some(report) = upcoming.next_if(|report| report.filed < *date) {
            let total: f64 = report.rows.iter().map(|(_, value)| value).sum();
            cash = 0.0;
            positions.clear();
            for (ticker, value) in &report.rows {
                let amount = portfolio * value / total;
                match price_of(ticker, date) {
                    Some(price) => positions.push(Position {
                        ticker,
                        units: amount / price,
                        price,
                    }),
                    None => cash += amount,
                }
            }
            if positions.is_empty() || total == 0.0 {
                return Err("Missing allocation prices".into());
            }
            max_cash = max_cash.max(cash / portfolio);
            started = true;
        }
        if started {
            points.push(Point {
                date: date.clone(),
                portfolio,
                spy: *spy,
            });
        }
    }
    if points.len() < 2 {
        return Err("Insufficient history".into());
    }
    let total = points[points.len() - 1].portfolio;
    let mut weights = BTreeMap::new();
    for position in &positions {
        *weights.entry(position.ticker.to_string()).or_insert(0.0) +=
            position.price * position.units / total;
    }
    Ok(PerformanceHistory {
        points,
        max_cash,
        weights,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::performance::returns_for;

    const DAYS: [&str; 4] = ["2025-12-30", "2025-12-31", "2026-01-02", "2026-01-05"];

    fn series(prices: &[f64]) -> BTreeMap<String, f64> {
        DAYS.iter()
            .zip(prices)
            .map(|(day, price)| (day.to_string(), *price))
            .collect()
    }

    fn prices() -> Prices {
        [
            ("SPY".to_string(), series(&[90.0, 100.0, 110.0, 120.0])),
            ("A".to_string(), series(&[5.0, 10.0, 12.0, 24.0])),
            ("B".to_string(), series(&[10.0, 20.0, 40.0, 44.0])),
        ]
        .into()
    }

    fn allocation(filed: &str, rows: &[(&str, f64)]) -> Allocation {
        Allocation {
            filed: filed.into(),
            rows: rows.iter().map(|(t, v)| (t.to_string(), *v)).collect(),
        }
    }

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() < 1e-9
    }

    #[test]
    fn waits_for_the_close_after_filing_and_chains_returns() {
        let reports = [
            allocation("2025-12-29", &[("A", 100.0)]),
            allocation("2025-12-31", &[("B", 500.0)]),
        ];
        let points = simulate(&reports, &prices()).unwrap().points;
        assert_eq!(points[1].portfolio, 2.0);
        assert!(close(points[2].portfolio, 2.4));
        assert!(close(points[3].portfolio, 2.64));
        let ytd = returns_for(&points, "YTD");
        assert_eq!(
            (&*ytd[0].date, ytd[0].portfolio, ytd[0].spy),
            ("2025-12-31", 0.0, 0.0)
        );
        let last = ytd.last().unwrap();
        assert!(close(last.portfolio, 0.32) && close(last.spy, 0.2));
    }

    #[test]
    fn holds_unpriced_weights_in_cash_and_carries_missing_closes() {
        let mut partial = prices();
        partial.insert("A".into(), series(&[5.0, 10.0]));
        let reports = [allocation("2025-12-29", &[("A", 75.0), ("missing", 25.0)])];
        let result = simulate(&reports, &partial).unwrap();
        assert_eq!(result.max_cash, 0.25);
        assert_eq!(result.points.last().unwrap().portfolio, 1.75);
    }
}
