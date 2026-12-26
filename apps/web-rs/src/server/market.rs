//! JSON endpoints backed by Alpaca market data.

use axum::Json;
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use chrono::DateTime;
use futures::future::try_join_all;
use serde::Deserialize;
use serde::de::DeserializeOwned;
use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Arc, LazyLock};
use std::time::Duration;
use tokio::sync::Mutex;

use super::movers::{MarketClock, Snapshots, calculate_movers, market_schedule, session_returns};
use super::simulation::{Allocation, Prices, simulate};
use super::{Error, now_ms, reports};
use crate::model::{MarketResult, PerformanceHistory, REFRESH_INTERVAL_MS};
use crate::performance::five_years_before;

const DAY_MS: i64 = 86_400_000;

struct Credentials {
    key: Option<String>,
    secret: Option<String>,
}

impl Credentials {
    fn read() -> Self {
        let read = |name| std::env::var(name).ok().filter(|v| !v.is_empty());
        Self {
            key: read("APCA_API_KEY_ID"),
            secret: read("APCA_API_SECRET_KEY"),
        }
    }
}

async fn alpaca<T: DeserializeOwned>(
    url: &str,
    query: &[(&str, String)],
    (key, secret): (&str, &str),
    timeout: Duration,
) -> Result<T, Error> {
    // Never follow redirects, so the credentials only go to Alpaca.
    static CLIENT: LazyLock<reqwest::Client> = LazyLock::new(|| {
        reqwest::Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .expect("the HTTP client configuration is valid")
    });
    let response = CLIENT
        .get(url)
        .query(query)
        .header("APCA-API-KEY-ID", key)
        .header("APCA-API-SECRET-KEY", secret)
        .timeout(timeout)
        .send()
        .await?;
    if response.status() != StatusCode::OK {
        return Err(format!("Alpaca returned {}", response.status()).into());
    }
    Ok(response.json().await?)
}

/// The latest movers and the time to refresh them.
async fn load_movers(credentials: (&str, &str)) -> Result<(MarketResult, i64), Error> {
    let list = reports::list().await?;
    let report = list.first().ok_or("No filing")?;
    let holdings = reports::mirror_holdings(report).await?;
    let mut symbols: BTreeSet<String> = ["SPY".to_string()].into();
    symbols.extend(holdings.rows.iter().map(|r| r.ticker.clone()));
    // The simulation still holds the previous allocation until the first
    // closing bell after a new filing.
    let filed = DateTime::parse_from_rfc3339(&format!("{}T00:00:00Z", report.filed))?;
    if let Some(previous) = list.get(1)
        && now_ms() - filed.timestamp_millis() < 7 * DAY_MS
    {
        let previous = reports::mirror_holdings(previous).await?;
        symbols.extend(previous.rows.iter().map(|r| r.ticker.clone()));
    }
    symbols.remove("");
    let query = [
        ("symbols", Vec::from_iter(symbols).join(",")),
        ("feed", "iex".to_string()),
    ];
    let timeout = Duration::from_secs(10);
    let (prices, clock) = tokio::try_join!(
        alpaca::<Snapshots>(
            "https://data.alpaca.markets/v2/stocks/snapshots",
            &query,
            credentials,
            timeout,
        ),
        alpaca::<MarketClock>(
            "https://paper-api.alpaca.markets/v2/clock",
            &[],
            credentials,
            timeout,
        ),
    )?;
    let now = now_ms();
    let (open, until) = market_schedule(&clock, now)?;
    let updated = DateTime::from_timestamp_millis(now).ok_or("Invalid system time")?;
    let result = MarketResult {
        movers: calculate_movers(&holdings.rows, &prices)?,
        session_returns: session_returns(&prices),
        updated: updated.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string(),
        report: report.date.clone(),
        open,
        refresh_after_ms: 0.0,
    };
    Ok((result, until))
}

/// `GET /api/movers`: 204 without credentials, 503 when data is unavailable.
pub async fn movers_response() -> Response {
    // Share one refresh across concurrent dashboard viewers on this server.
    // A failure is shared too, until the next refresh is due.
    static CACHE: Mutex<Option<(i64, Option<MarketResult>)>> = Mutex::const_new(None);
    let credentials = Credentials::read();
    let (key, secret) = match (&credentials.key, &credentials.secret) {
        (Some(key), Some(secret)) => (key, secret),
        (None, None) => return StatusCode::NO_CONTENT.into_response(),
        _ => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };
    let mut cache = CACHE.lock().await;
    if cache.as_ref().is_none_or(|(until, _)| *until <= now_ms()) {
        *cache = Some(match load_movers((key, secret)).await {
            Ok((result, until)) => (until, Some(result)),
            Err(error) => {
                eprintln!("Market data unavailable: {error}");
                (now_ms() + REFRESH_INTERVAL_MS, None)
            }
        });
    }
    let Some((until, Some(mut result))) = cache.clone() else {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    };
    result.refresh_after_ms = (until - now_ms()).max(1000) as f64;
    ([(header::CACHE_CONTROL, "no-store")], Json(result)).into_response()
}

#[derive(Deserialize)]
struct BarsPage {
    bars: BTreeMap<String, Vec<DailyBar>>,
    next_page_token: Option<String>,
}
#[derive(Deserialize)]
struct DailyBar {
    t: String,
    c: f64,
}

async fn load_performance(
    credentials: (&str, &str),
    end: &str,
) -> Result<PerformanceHistory, Error> {
    let cutoff = five_years_before(end.parse()?)
        .ok_or("Invalid end date")?
        .to_string();
    let mut list = reports::list().await?.to_vec();
    list.sort_by(|a, b| a.filed.cmp(&b.filed));
    let first = list
        .iter()
        .rposition(|r| r.filed < cutoff)
        .ok_or("Missing initial filing")?;
    let mut allocations = Vec::new();
    // Limit concurrent requests to the filing mirror.
    for chunk in list[first..].chunks(4) {
        let loaded = try_join_all(chunk.iter().map(|report| async move {
            let holdings = reports::mirror_holdings(report).await?;
            Ok::<_, Error>(Allocation {
                filed: report.filed.clone(),
                rows: holdings
                    .rows
                    .iter()
                    .map(|r| (r.ticker.clone(), r.value))
                    .collect(),
            })
        }))
        .await?;
        allocations.extend(loaded);
    }
    let mut symbols: BTreeSet<&str> = ["SPY"].into();
    symbols.extend(
        allocations
            .iter()
            .flat_map(|a| a.rows.iter().map(|r| &*r.0)),
    );
    symbols.remove("");
    let base = [
        ("symbols", Vec::from_iter(symbols).join(",")),
        ("timeframe", "1Day".into()),
        ("adjustment", "all".into()),
        ("feed", "sip".into()),
        ("start", list[first].filed.clone()),
        ("end", format!("{end}T21:05:00Z")),
        ("limit", "10000".into()),
    ];
    let mut prices = Prices::new();
    let mut token: Option<String> = None;
    loop {
        let mut query = base.to_vec();
        query.extend(token.map(|token| ("page_token", token)));
        let page: BarsPage = alpaca(
            "https://data.alpaca.markets/v2/stocks/bars",
            &query,
            credentials,
            Duration::from_secs(20),
        )
        .await?;
        for (ticker, bars) in page.bars {
            let series = prices.entry(ticker).or_default();
            for bar in bars {
                let date = bar.t.get(..10).ok_or("Invalid bar time")?;
                if bar.c.is_nan() || bar.c <= 0.0 {
                    return Err("Invalid closing price".into());
                }
                series.insert(date.to_string(), bar.c);
            }
        }
        token = page.next_page_token.filter(|t| !t.is_empty());
        if token.is_none() {
            break;
        }
    }
    simulate(&allocations, &prices)
}

async fn performance(credentials: (&str, &str)) -> Result<Arc<PerformanceHistory>, Error> {
    static CACHE: Mutex<Option<(String, Arc<PerformanceHistory>)>> = Mutex::const_new(None);
    // Allow the US close and the Basic plan's SIP delay before including today.
    let end = DateTime::from_timestamp_millis(now_ms() - 77_400_000)
        .ok_or("Invalid system time")?
        .date_naive()
        .to_string();
    let mut cache = CACHE.lock().await;
    if let Some((cached_end, history)) = &*cache
        && *cached_end == end
    {
        return Ok(history.clone());
    }
    let history = Arc::new(load_performance(credentials, &end).await?);
    *cache = Some((end, history.clone()));
    Ok(history)
}

/// `GET /api/performance`: 204 without credentials, 503 when unavailable.
pub async fn performance_response() -> Response {
    let credentials = Credentials::read();
    let (Some(key), Some(secret)) = (&credentials.key, &credentials.secret) else {
        return StatusCode::NO_CONTENT.into_response();
    };
    match performance((key, secret)).await {
        Ok(history) => Json(&*history).into_response(),
        Err(error) => {
            eprintln!("Price history unavailable: {error}");
            StatusCode::SERVICE_UNAVAILABLE.into_response()
        }
    }
}
