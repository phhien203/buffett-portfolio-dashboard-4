//! The largest estimated contributions to today's change.

use leptos::either::EitherOf3;
use leptos::prelude::*;

use super::market::Market;
use super::skeletons::MoversSkeleton;
use super::ui::Card;
use crate::format::{signed_dollars, signed_percent};
use crate::model::{MarketResult, Mover, REFRESH_INTERVAL_MS, sector_color};

/// Sample data shown while Alpaca is not connected.
const EXAMPLE_CHANGE: (f64, f64) = (-1.45e9, -0.0048);
const EXAMPLE_MOVERS: [(&str, &str, f64); 8] = [
    ("Apple", "technology", -1.11e9),
    ("American Express", "financials", 248e6),
    ("Coca-Cola", "staples", -167e6),
    ("Alphabet", "media", -144e6),
    ("Moody’s", "financials", -84e6),
    ("DaVita", "health", -81e6),
    ("Delta Air Lines", "industrials", -66e6),
    ("Chubb", "financials", 61e6),
];

#[component]
fn Heading() -> impl IntoView {
    view! { <h2>"Who moved the portfolio today?"</h2> }
}

#[component]
pub fn MoversPanel(market: RwSignal<Market>) -> impl IntoView {
    view! {
        <Card class="movers">
            {move || {
                market
                    .with(|market| match market {
                        Market::Loading => {
                            EitherOf3::A(
                                view! {
                                    <Heading/>
                                    <MoversSkeleton/>
                                },
                            )
                        }
                        Market::Unavailable => {
                            EitherOf3::B(
                                view! {
                                    <Heading/>
                                    <output>
                                        "Market data unavailable. Retrying in one minute."
                                    </output>
                                },
                            )
                        }
                        Market::Demo => {
                            let movers = EXAMPLE_MOVERS
                                .map(|(name, code, value)| Mover {
                                    name: name.into(),
                                    code: code.into(),
                                    value,
                                });
                            EitherOf3::C(loaded(None, EXAMPLE_CHANGE, &movers))
                        }
                        Market::Ready(result) => {
                            let movers = &result.movers;
                            EitherOf3::C(
                                loaded(
                                    Some(result),
                                    (movers.change, movers.ratio),
                                    &movers.movers,
                                ),
                            )
                        }
                    })
            }}
        </Card>
    }
}

fn status(result: &MarketResult) -> impl IntoView + use<> {
    let seconds = REFRESH_INTERVAL_MS / 1000;
    let (badge, hint, market) = if result.open {
        (
            format!("Live · {seconds}s"),
            format!("Prices refresh every {seconds} seconds"),
            "open",
        )
    } else {
        (
            "Paused".to_string(),
            "Updates resume when the market opens".to_string(),
            "closed",
        )
    };
    let details = format!(
        "IEX · Market {market} · {} · Checked {} UTC · {}/{} priced",
        result.movers.session,
        // `updated` is an ISO 8601 time in UTC.
        result.updated.get(11..16).unwrap_or("—"),
        result.movers.covered,
        result.movers.count,
    );
    view! {
        <output class="refresh-badge" data-live=result.open.to_string() title=hint>
            {badge}
        </output>
        <span title=format!(
            "Estimated using {} holdings. Prices checked at {}",
            result.report,
            result.updated,
        )>{details}</span>
    }
}

fn is_loss(value: f64) -> String {
    (value < 0.0).to_string()
}

fn loaded(
    result: Option<&MarketResult>,
    (change, ratio): (f64, f64),
    movers: &[Mover],
) -> impl IntoView + use<> {
    let max = movers.iter().map(|m| m.value.abs()).fold(1.0, f64::max);
    let status = result.map(status);
    let is_sample = status.is_none();
    let rows = movers
        .iter()
        .map(|mover| {
            let value = signed_dollars(mover.value);
            view! {
                <li title=format!("{}: {value}", mover.name)>
                    <div class="flex min-w-0 items-center gap-1.5">
                        <i
                            class="size-2 shrink-0 rounded-xs"
                            style=format!("background:{}", sector_color(&mover.code))
                        ></i>
                        <span class="truncate font-semibold">{mover.name.clone()}</span>
                    </div>
                    <div class="movement-track">
                        <div
                            data-loss=is_loss(mover.value)
                            class="movement-bar"
                            style=format!("width:{}%", mover.value.abs() / max * 50.0)
                        >
                            <span class="num">{value.clone()}</span>
                        </div>
                    </div>
                </li>
            }
        })
        .collect_view();
    view! {
        <div class="flex items-center justify-between gap-1">
            <Heading/>
            <strong class="num whitespace-nowrap" data-loss=is_loss(change)>
                {format!("{} ({})", signed_dollars(change), signed_percent(ratio))}
            </strong>
        </div>
        <div class="market-status">
            {is_sample.then(|| view! { <b>"Sample data · Alpaca not connected"</b> })}
            {status}
        </div>
        <div class="movement-key">
            <span>"Est. vs. previous close"</span>
            <div>
                <b data-loss="true">"◀ lost"</b>
                "\u{3000}"
                <b data-loss="false">"gained ▶"</b>
            </div>
        </div>
        <ol aria-label="Largest estimated daily contributions">{rows}</ol>
    }
}
