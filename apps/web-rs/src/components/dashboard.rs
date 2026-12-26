use leptos::prelude::*;
use leptos::task::spawn_local;
use leptos_router::NavigateOptions;
use leptos_router::hooks::{use_navigate, use_query_map};

use super::breakdown::Breakdown;
use super::history::{HistoryChart, HistoryHeader};
use super::market::MarketPanels;
use super::skeletons::{HistorySkeleton, METRIC_LABELS};
use super::ui::{Card, CardContent, CardDescription, CardHeader, Icon, IconView};
use crate::api::get_dashboard;
use crate::format::compact_total;
use crate::model::{Dashboard, History, quarter_label};

/// Opens a quarter without scrolling or reloading the page.
pub fn use_open_quarter() -> impl Fn(&str) + Clone + 'static {
    let navigate = use_navigate();
    move |date| {
        navigate(
            &format!("/?quarter={date}"),
            NavigateOptions {
                scroll: false,
                ..Default::default()
            },
        );
    }
}

#[component]
pub fn DashboardView(
    initial: Dashboard,
    history: OnceResource<Result<History, ServerFnError>>,
) -> impl IntoView {
    let query = use_query_map();
    let latest = initial.dates.first().cloned().unwrap_or_default();
    let requested = Memo::new(move |_| {
        query
            .with(|q| q.get("quarter"))
            .filter(|q| !q.is_empty())
            .unwrap_or_else(|| latest.clone())
    });
    let current = RwSignal::new(initial);

    // Follow the URL. The previous quarter stays visible while one loads.
    Effect::new(move || {
        let date = requested.get();
        if current.with_untracked(|c| c.date == date) {
            return;
        }
        spawn_local(async move {
            let result = get_dashboard(Some(date.clone())).await;
            // Ignore a response the visitor has already navigated away from.
            if requested.try_get_untracked() != Some(date) {
                return;
            }
            match result {
                Ok(Some(dashboard)) => current.set(dashboard),
                // Let the server render the message for this URL.
                Ok(None) | Err(_) => {
                    let _ = window().location().reload();
                }
            }
        });
    });

    let shown_date = Memo::new(move |_| current.with(|c| c.date.clone()));
    let metrics = move || {
        current.with(|c| {
            let total = c.industries.iter().map(|g| g.value).sum();
            let companies: usize = c.industries.iter().map(|g| g.companies.len()).sum();
            [compact_total(total), companies.to_string(), c.date.clone()]
        })
    };
    view! {
        <QuarterSelect
            selected=requested
            dates=current.with_untracked(|c| c.dates.clone())
        />
        <div class="metrics">
            {std::array::from_fn::<
                _,
                3,
                _,
            >(|i| {
                view! {
                    <Card>
                        <CardHeader>
                            <CardDescription>{METRIC_LABELS[i]}</CardDescription>
                            <div data-slot="card-title" class="num text-base leading-snug font-medium">
                                {move || metrics()[i].clone()}
                            </div>
                        </CardHeader>
                    </Card>
                }
            })}
        </div>
        <div class="dashboard">
            // A new quarter starts with a fresh, closed chart.
            {move || {
                shown_date.track();
                view! { <Breakdown industries=current.with_untracked(|c| c.industries.clone())/> }
            }}
            <Suspense fallback=HistorySkeleton>
                {move || Suspend::new(async move {
                    match history.await {
                        Ok(history) if history.quarters.len() >= 2 => {
                            view! { <HistoryChart history current=shown_date/> }.into_any()
                        }
                        Ok(_) => {
                            view! {
                                <HistoryMessage text="At least two quarters are needed to show portfolio changes."/>
                            }
                                .into_any()
                        }
                        Err(_) => {
                            view! { <HistoryMessage text="Portfolio history unavailable."/> }
                                .into_any()
                        }
                    }
                })}
            </Suspense>
            <MarketPanels/>
        </div>
        <Sources current/>
    }
}

#[component]
fn HistoryMessage(text: &'static str) -> impl IntoView {
    view! {
        <Card>
            <HistoryHeader/>
            <CardContent class="">
                <p>{text}</p>
            </CardContent>
        </Card>
    }
}

#[component]
fn QuarterSelect(selected: Memo<String>, dates: Vec<String>) -> impl IntoView {
    let open_quarter = use_open_quarter();
    view! {
        <div class="controls">
            <label for="quarter">"Reporting quarter"</label>
            <div class="relative w-fit">
                <select
                    id="quarter"
                    class="border-input focus-visible:border-ring focus-visible:ring-ring/50 h-8 w-full min-w-0 appearance-none rounded-lg border bg-transparent py-1 pr-8 pl-2.5 text-sm transition-colors outline-none select-none focus-visible:ring-3"
                    prop:value=selected
                    on:change=move |event| open_quarter(&event_target_value(&event))
                >
                    {dates
                        .into_iter()
                        .map(|date| {
                            let label = quarter_label(&date);
                            let value = date.clone();
                            view! {
                                <option
                                    class="bg-[Canvas] text-[CanvasText]"
                                    value=value
                                    selected=move || selected.with(|s| *s == date)
                                >
                                    {label}
                                </option>
                            }
                        })
                        .collect_view()}
                </select>
                <IconView
                    icon=Icon::ChevronDown
                    class="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 select-none"
                />
            </div>
        </div>
    }
}

#[component]
fn Sources(current: RwSignal<Dashboard>) -> impl IntoView {
    view! {
        <button type="button" class="info" popovertarget="sources" aria-label="About the data">
            <IconView icon=Icon::Info size=19/>
        </button>
        <footer id="sources" popover="auto">
            <button
                type="button"
                class="info float-right"
                popovertarget="sources"
                aria-label="Close"
            >
                <IconView icon=Icon::Close size=18/>
            </button>
            <h2>"About the data"</h2>
            <p>
                <strong>"Estimated performance."</strong>
                " The simulation uses reported 13F weights from 13f.info at the first close after each filing date. It compares Alpaca’s adjusted daily closing prices with SPY, an ETF tracking the S&P 500. Unpriced holdings start as cash; later gaps use the last price. The model excludes fees and taxes. It does not represent Berkshire’s actual returns. The latest point uses IEX price changes until adjusted closes are available, independently of the selected quarter."
            </p>
            <p>
                "Daily movers use the latest 13F share counts from 13f.info, regardless of the selected quarter. Estimates compare Alpaca IEX daily prices with the previous close. Prices refresh every minute while the market is open and this tab is visible. Totals include all priced positions. Unreported trades, splits and dividends can affect these estimates."
            </p>
            <p>
                <strong>"How are sectors grouped?"</strong>
                " We sort companies into eight sectors of our own, based on their U.S. industry code (SIC). SIC groups alone would split the portfolio into 30+ slices, and GICS, the investor standard, is licensed data. Companies without a verified match stay in “Unclassified.” "
                <a href="https://www.osha.gov/data/sic-manual">"SIC groups"</a>
                " · "
                <a href="https://github.com/kovagent/sectorkit/blob/7d2da3b3652c43d7f5ab045c1ed41255955fed77/data/2026-06-19/sectors.json">
                    "Company codes"
                </a>
            </p>
            <p>
                <strong>"About these numbers."</strong>
                " Values are from the original quarterly report, filed "
                {move || current.with(|c| c.filed.clone())}
                ". They exclude later amendments and do not show today’s prices or everything Berkshire owns. "
                <a href=move || current.with(|c| c.report_url.clone())>"View Berkshire’s report"</a>
                " · "
                <a href=move || current.with(|c| c.source.clone())>"Data used for this chart"</a>
            </p>
        </footer>
    }
}
