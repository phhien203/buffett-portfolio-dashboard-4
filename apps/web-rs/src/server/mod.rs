//! Server-only data loading.

mod company_names;
mod industries;
mod market;
mod movers;
mod reports;
mod simulation;

pub use market::{movers_response, performance_response};

use crate::model::{Dashboard, History};
use futures::{StreamExt, stream};
use std::time::{SystemTime, UNIX_EPOCH};

pub type Error = Box<dyn std::error::Error + Send + Sync>;

/// Milliseconds since the Unix epoch.
fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

/// The report for `quarter`, or the latest one. `None` if there is no report
/// for that quarter.
pub async fn dashboard(quarter: Option<&str>) -> Result<Option<Dashboard>, Error> {
    let reports = reports::list().await?;
    let report = match quarter.filter(|q| !q.is_empty()) {
        Some(quarter) => reports.iter().find(|r| r.date == quarter),
        None => reports.first(),
    };
    let Some(report) = report else {
        return Ok(None);
    };
    let holdings = reports::holdings(report).await?;
    Ok(Some(Dashboard {
        id: report.id.clone(),
        date: report.date.clone(),
        filed: report.filed.clone(),
        report_url: reports::report_url(&report.id),
        source: holdings.source.clone(),
        industries: industries::group_holdings(&holdings.rows),
        dates: reports.iter().map(|r| r.date.clone()).collect(),
    }))
}

/// Sector totals for every quarter. Loads a few reports at a time to stay well
/// under SEC's rate limit and leaves out the ones that fail.
pub async fn history() -> Result<History, Error> {
    let reports = reports::list().await?;
    let loaded: Vec<_> = stream::iter(reports.to_vec())
        .map(|report| async move {
            match reports::holdings(&report).await {
                Ok(holdings) => Some((report.date, industries::group_holdings(&holdings.rows))),
                Err(error) => {
                    eprintln!("Skipping the {} report: {error}", report.date);
                    None
                }
            }
        })
        .buffer_unordered(6)
        .filter_map(|loaded| async { loaded })
        .collect()
        .await;
    let missing = reports.len() - loaded.len();
    Ok(industries::build_history(loaded, missing))
}
