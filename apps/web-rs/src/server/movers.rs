//! Estimated daily contributions from Alpaca IEX snapshots.

use chrono::DateTime;
use serde::Deserialize;
use std::collections::BTreeMap;

use super::Error;
use super::industries::group_holdings;
use super::reports::Holding;
use crate::model::{Mover, Movers, REFRESH_INTERVAL_MS, SessionReturns};

#[derive(Deserialize)]
pub struct MarketClock {
    is_open: bool,
    next_open: String,
    next_close: String,
}

/// Whether the market is open, and when prices should next be refreshed.
pub fn market_schedule(clock: &MarketClock, now: i64) -> Result<(bool, i64), Error> {
    let ms = |time: &str| DateTime::parse_from_rfc3339(time).map(|t| t.timestamp_millis());
    let (open, close) = (ms(&clock.next_open)?, ms(&clock.next_close)?);
    let until = if clock.is_open {
        close.min(now + REFRESH_INTERVAL_MS)
    } else {
        open
    };
    Ok((clock.is_open, until))
}

#[derive(Deserialize)]
pub struct Bar {
    #[serde(rename = "c")]
    close: f64,
    #[serde(rename = "t")]
    time: String,
}

impl Bar {
    fn date(&self) -> &str {
        self.time.get(..10).unwrap_or_default()
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    daily_bar: Option<Bar>,
    prev_daily_bar: Option<Bar>,
}

pub type Snapshots = BTreeMap<String, Option<Snapshot>>;

/// Today's and the previous session's prices.
fn bars<'a>(prices: &'a Snapshots, ticker: &str) -> Option<(&'a Bar, &'a Bar)> {
    let snapshot = prices.get(ticker)?.as_ref()?;
    let bars = snapshot
        .daily_bar
        .as_ref()
        .zip(snapshot.prev_daily_bar.as_ref())?;
    (bars.0.close > 0.0 && bars.1.close > 0.0).then_some(bars)
}

/// Price changes for symbols that traded in the same two sessions as SPY.
pub fn session_returns(prices: &Snapshots) -> Option<SessionReturns> {
    let (current, prior) = bars(prices, "SPY")?;
    let (date, previous) = (current.date(), prior.date());
    if previous >= date {
        return None;
    }
    let changes = prices
        .keys()
        .filter_map(|symbol| {
            let (current, prior) = bars(prices, symbol)?;
            (current.date() == date && prior.date() == previous)
                .then(|| (symbol.clone(), current.close / prior.close - 1.0))
        })
        .collect();
    Some(SessionReturns {
        date: date.into(),
        previous: previous.into(),
        changes,
    })
}

pub fn calculate_movers(rows: &[Holding], prices: &Snapshots) -> Result<Movers, Error> {
    let session = rows
        .iter()
        .filter_map(|row| {
            Some(
                prices
                    .get(&row.ticker)?
                    .as_ref()?
                    .daily_bar
                    .as_ref()?
                    .date(),
            )
        })
        .max()
        .unwrap_or_default();
    let mut base = 0.0;
    let mut change = 0.0;
    let contributions: Vec<Holding> = rows
        .iter()
        .filter_map(|row| {
            let (current, prior) = bars(prices, &row.ticker)?;
            if current.date() != session || prior.time >= current.time || row.shares <= 0.0 {
                return None;
            }
            let value = row.shares * (current.close - prior.close);
            base += row.shares * prior.close;
            change += value;
            Some(Holding {
                value,
                ..row.clone()
            })
        })
        .collect();
    if session.is_empty() || base == 0.0 {
        return Err("No matching daily prices".into());
    }
    let mut movers: Vec<Mover> = group_holdings(&contributions)
        .into_iter()
        .flat_map(|industry| {
            let code = industry.code;
            industry.companies.into_iter().map(move |company| Mover {
                name: company.name,
                code: code.clone(),
                value: company.value,
            })
        })
        .collect();
    movers.sort_by(|a, b| b.value.abs().total_cmp(&a.value.abs()));
    movers.truncate(8);
    Ok(Movers {
        change,
        ratio: change / base,
        movers,
        session: session.into(),
        covered: contributions.len(),
        count: rows.len(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Point;
    use crate::performance::session_point;
    use serde_json::json;

    #[test]
    fn schedules_the_next_opening_a_minute_or_an_imminent_early_close() {
        let mut clock = MarketClock {
            is_open: false,
            next_open: "2026-11-27T09:30:00-05:00".into(),
            next_close: "2026-11-27T13:00:00-05:00".into(),
        };
        let open = 1_795_789_800_000;
        let close = open + 12_600_000;
        assert_eq!(
            market_schedule(&clock, open - 86_400_000).unwrap(),
            (false, open)
        );
        clock.is_open = true;
        assert_eq!(market_schedule(&clock, open).unwrap().1, open + 60_000);
        assert_eq!(market_schedule(&clock, close - 5000).unwrap().1, close);
    }

    fn prices() -> Snapshots {
        let bar = |day: &str, c: f64| json!({ "t": format!("{day}T05:00:00Z"), "c": c });
        let (older, prior, date) = ("2026-03-05", "2026-03-06", "2026-03-09");
        serde_json::from_value(json!({
            "SPY": { "prevDailyBar": bar(prior, 100.0), "dailyBar": bar(date, 98.0) },
            "A": { "prevDailyBar": bar(prior, 10.0), "dailyBar": bar(date, 11.0) },
            "B": { "prevDailyBar": bar(older, 10.0), "dailyBar": bar(prior, 20.0) },
            "C": null,
        }))
        .unwrap()
    }

    #[test]
    fn uses_only_matching_sessions_and_never_compounds_a_live_point() {
        let session = session_returns(&prices());
        let point = |date: &str, portfolio, spy| Point {
            date: date.into(),
            portfolio,
            spy,
        };
        let weights = [("A".to_string(), 0.6), ("B".to_string(), 0.4)].into();
        let mut history = vec![point("2026-03-06", 2.0, 200.0)];
        let live = session_point(&history, &weights, session.as_ref()).unwrap();
        assert_eq!(live.date, "2026-03-09");
        assert!((live.portfolio - 2.12).abs() < 1e-9);
        assert_eq!(live.spy, 196.0);
        history.push(live);
        assert_eq!(session_point(&history, &weights, session.as_ref()), None);
        assert_eq!(session_returns(&Snapshots::new()), None);
    }

    #[test]
    fn totals_priced_positions_and_ranks_them_by_size() {
        let row = |ticker: &str, shares| Holding {
            name: ticker.into(),
            cusip: ticker.into(),
            ticker: ticker.into(),
            shares,
            ..Default::default()
        };
        let rows = [
            row("A", 5.0),
            row("SPY", 10.0),
            row("B", 1.0),
            row("D", 1.0),
        ];
        let movers = calculate_movers(&rows, &prices()).unwrap();
        assert_eq!((movers.covered, movers.count), (2, 4));
        assert_eq!(movers.change, -15.0);
        assert_eq!(movers.ratio, -15.0 / 1050.0);
        let names: Vec<_> = movers.movers.iter().map(|m| &*m.name).collect();
        assert_eq!(names, ["SPY", "A"]);
        assert!(calculate_movers(&rows, &Snapshots::new()).is_err());
    }
}
