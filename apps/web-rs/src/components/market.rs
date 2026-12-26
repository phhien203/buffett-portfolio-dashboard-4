//! Live market data shared by the performance and movers panels.

use gloo_net::http::Request;
use leptos::prelude::*;
use leptos::task::spawn_local;
use std::time::Duration;

use super::movers::MoversPanel;
use super::performance::PerformancePanel;
use crate::browser::{is_hidden, on_visibility_change};
use crate::model::{MarketResult, REFRESH_INTERVAL_MS};

#[derive(Clone, Debug, Default, PartialEq)]
pub enum Market {
    #[default]
    Loading,
    /// Alpaca is not connected; show sample data.
    Demo,
    Unavailable,
    Ready(Box<MarketResult>),
}

impl Market {
    pub fn ready(&self) -> Option<&MarketResult> {
        match self {
            Self::Ready(result) => Some(result),
            _ => None,
        }
    }
}

async fn fetch_market() -> Market {
    let request = Request::get("/api/movers").cache(web_sys::RequestCache::NoStore);
    match request.send().await {
        Ok(response) if response.status() == 204 => Market::Demo,
        Ok(response) if response.ok() => {
            response.json().await.map_or(Market::Unavailable, |result| {
                Market::Ready(Box::new(result))
            })
        }
        _ => Market::Unavailable,
    }
}

/// Refreshes `market` on the server's schedule while the tab is visible.
#[derive(Clone, Copy)]
struct Refresher {
    market: RwSignal<Market>,
    /// Changes when pending work is abandoned.
    generation: StoredValue<u32>,
    timer: StoredValue<Option<TimeoutHandle>>,
}

impl Refresher {
    fn stop(self) {
        self.generation.try_update_value(|n| *n += 1);
        if let Some(timer) = self.timer.try_update_value(Option::take).flatten() {
            timer.clear();
        }
    }

    fn refresh(self) {
        let generation = self.generation.try_get_value();
        spawn_local(async move {
            let result = fetch_market().await;
            if generation.is_none() || self.generation.try_get_value() != generation {
                return;
            }
            let delay = result.ready().map_or(REFRESH_INTERVAL_MS as f64, |r| {
                r.refresh_after_ms.max(1000.0)
            });
            self.market.set(result);
            let timer = set_timeout_with_handle(
                move || {
                    // An abandoned timer does nothing, even if it still fires.
                    if self.generation.try_get_value() == generation {
                        self.refresh();
                    }
                },
                // Browsers cannot wait longer than a signed 32-bit duration.
                Duration::from_millis(delay.min(f64::from(i32::MAX)) as u64),
            );
            self.timer.set_value(timer.ok());
        });
    }

    fn restart(self) {
        self.stop();
        if !is_hidden() {
            self.refresh();
        }
    }
}

fn use_market() -> RwSignal<Market> {
    let refresher = Refresher {
        market: RwSignal::new(Market::default()),
        generation: StoredValue::new(0),
        timer: StoredValue::new(None),
    };
    Effect::new(move || {
        refresher.restart();
        on_visibility_change(move || refresher.restart());
        on_cleanup(move || refresher.stop());
    });
    refresher.market
}

#[component]
pub fn MarketPanels() -> impl IntoView {
    let market = use_market();
    view! {
        <PerformancePanel market/>
        <MoversPanel market/>
    }
}
