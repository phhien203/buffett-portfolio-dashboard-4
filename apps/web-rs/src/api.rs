//! Server functions the page loads its data with.

use leptos::prelude::*;

use crate::model::{Dashboard, History};

#[cfg(feature = "ssr")]
fn unavailable(error: crate::server::Error) -> ServerFnError {
    // Log the cause; the browser only learns that loading failed.
    eprintln!("Report unavailable: {error}");
    ServerFnError::ServerError("Report unavailable".into())
}

/// The report for a quarter, or the latest one. `None` if it does not exist.
#[server(prefix = "/api", endpoint = "dashboard")]
pub async fn get_dashboard(quarter: Option<String>) -> Result<Option<Dashboard>, ServerFnError> {
    crate::server::dashboard(quarter.as_deref())
        .await
        .map_err(unavailable)
}

/// Sector shares for every quarter.
#[server(prefix = "/api", endpoint = "history")]
pub async fn get_history() -> Result<History, ServerFnError> {
    crate::server::history().await.map_err(unavailable)
}
