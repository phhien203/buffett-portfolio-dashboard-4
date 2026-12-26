//! Simulated portfolio returns next to SPY.

use gloo_net::http::Request;
use leptos::ev::PointerEvent;
use leptos::prelude::*;
use leptos::task::spawn_local;
use leptos::{html, svg};
use std::time::Duration;

use super::market::Market;
use super::skeletons::PerformanceSkeleton;
use super::ui::{Card, Icon, IconView};
use crate::browser::{is_hidden, observe_size, on_visibility_change, pointer_position};
use crate::format::{money, percent, signed};
use crate::model::{PerformanceHistory, Point};
use crate::performance::{
    PERIODS, PerformanceLayout, is_valid, returns_for, session_point, until_final_close,
};

#[derive(Clone, Debug, PartialEq)]
enum Status {
    Loading,
    /// Alpaca is not connected.
    Offline,
    Unavailable,
    Ready,
}

async fn fetch_history(reload: bool) -> Result<Option<PerformanceHistory>, ()> {
    let cache = if reload {
        web_sys::RequestCache::Reload
    } else {
        web_sys::RequestCache::Default
    };
    let request = Request::get("/api/performance").cache(cache);
    let response = request.send().await.map_err(drop)?;
    if response.status() == 204 {
        return Ok(None);
    }
    if !response.ok() {
        return Err(());
    }
    let history: PerformanceHistory = response.json().await.map_err(drop)?;
    is_valid(&history.points).then_some(Some(history)).ok_or(())
}

#[component]
pub fn PerformancePanel(market: RwSignal<Market>) -> impl IntoView {
    let period = RwSignal::new("1Y");
    let cursor = RwSignal::new(None::<usize>);
    let status = RwSignal::new(Status::Loading);
    let history = RwSignal::new(None::<PerformanceHistory>);
    let attempt = RwSignal::new(0_u32);
    let retry = move || attempt.update(|n| *n += 1);

    Effect::new(move || {
        let current = attempt.get();
        spawn_local(async move {
            let result = fetch_history(current > 0).await;
            if attempt.try_get_untracked() != Some(current) {
                return;
            }
            let next = match &result {
                Ok(Some(_)) => Status::Ready,
                Ok(None) => Status::Offline,
                Err(()) => Status::Unavailable,
            };
            history.set(result.ok().flatten());
            status.set(next);
        });
    });

    // Refresh adjusted history when a preliminary session can be finalized.
    // A tab left open overnight must not keep yesterday's starting weights.
    let session = Memo::new(move |_| {
        market.with(|m| Some(m.ready()?.session_returns.as_ref()?.date.clone()))
    });
    let last_close =
        Memo::new(move |_| history.with(|h| Some(h.as_ref()?.points.last()?.date.clone())));
    Effect::new(move || {
        let (Some(session), Some(close)) = (session.get(), last_close.get()) else {
            return;
        };
        if session <= close {
            return;
        }
        let remaining = move || until_final_close(&session, js_sys::Date::now());
        let Some(wait) = remaining() else { return };
        let refresh = move || {
            if !is_hidden() && remaining() == Some(0.0) {
                retry();
            }
        };
        let timer = set_timeout_with_handle(refresh.clone(), Duration::from_millis(wait as u64));
        on_visibility_change(refresh);
        on_cleanup(move || {
            if let Ok(timer) = timer {
                timer.clear();
            }
        });
    });

    let live = Memo::new(move |_| {
        history.with(|h| {
            let history = h.as_ref()?;
            market.with(|m| {
                let session = m.ready()?.session_returns.as_ref();
                session_point(&history.points, &history.weights, session)
            })
        })
    });
    let points = Memo::new(move |_| {
        history.with(|h| {
            let mut points = h.as_ref().map_or_else(Vec::new, |h| h.points.clone());
            points.extend(live.get());
            returns_for(&points, period.get())
        })
    });
    let estimate_time = Memo::new(move |_| {
        live.with(Option::is_some)
            .then(|| market.with(|m| Some(m.ready()?.updated.clone())))
            .flatten()
    });
    let max_cash = Memo::new(move |_| history.with(|h| h.as_ref().map_or(0.0, |h| h.max_cash)));
    let select_period = move |label: &'static str| {
        cursor.set(None);
        period.set(label);
    };

    view! {
        <Card class="performance">
            <div class="performance-heading">
                <div class="flex items-center gap-1">
                    <h2>"How has the portfolio performed?"</h2>
                    <Guide period points/>
                </div>
                <fieldset class="flex" aria-label="Performance range">
                    {PERIODS
                        .map(|label| {
                            view! {
                                <button
                                    type="button"
                                    class="num"
                                    aria-pressed=move || (period.get() == label).to_string()
                                    on:click=move |_| select_period(label)
                                >
                                    {label}
                                </button>
                            }
                        })}
                </fieldset>
                <select
                    aria-label="Performance range"
                    class="num"
                    prop:value=move || period.get()
                    on:change=move |event| {
                        let value = event_target_value(&event);
                        if let Some(label) = PERIODS.into_iter().find(|p| *p == value) {
                            select_period(label);
                        }
                    }
                >
                    {PERIODS
                        .map(|label| {
                            view! {
                                <option value=label selected=move || period.get() == label>
                                    {label}
                                </option>
                            }
                        })}
                </select>
            </div>
            {move || match status.get() {
                Status::Loading => view! { <PerformanceSkeleton/> }.into_any(),
                Status::Offline => {
                    view! { <p>"Connect Alpaca to compare returns with SPY."</p> }.into_any()
                }
                Status::Unavailable => {
                    view! {
                        <p>
                            "Price history unavailable. "
                            <button
                                class="cursor-pointer underline"
                                type="button"
                                on:click=move |_| {
                                    status.set(Status::Loading);
                                    retry();
                                }
                            >
                                "Retry"
                            </button>
                        </p>
                    }
                        .into_any()
                }
                Status::Ready => {
                    view! { <Plot points cursor estimate_time max_cash/> }.into_any()
                }
            }}
        </Card>
    }
}

#[component]
fn Plot(
    points: Memo<Vec<Point>>,
    /// The inspected session; the latest one when `None`.
    cursor: RwSignal<Option<usize>>,
    estimate_time: Memo<Option<String>>,
    max_cash: Memo<f64>,
) -> impl IntoView {
    let layout = Memo::new(move |_| points.with(|p| PerformanceLayout::new(p)));
    view! {
        <Show
            when=move || layout.with(Option::is_some)
            fallback=|| view! { <p>"Too few sessions for this range."</p> }
        >
            <PlotContent
                points
                layout=Signal::derive(move || layout.get())
                cursor
                estimate_time
                max_cash
            />
        </Show>
    }
}

#[component]
fn PlotContent(
    points: Memo<Vec<Point>>,
    layout: Signal<Option<PerformanceLayout>>,
    cursor: RwSignal<Option<usize>>,
    estimate_time: Memo<Option<String>>,
    max_cash: Memo<f64>,
) -> impl IntoView {
    let last = Memo::new(move |_| points.with(|p| p.len().saturating_sub(1)));
    let index = Memo::new(move |_| cursor.get().unwrap_or(last.get()).min(last.get()));
    let active = Memo::new(move |_| points.with(|p| p.get(index.get()).cloned()));
    let date = move || active.with(|p| p.as_ref().map_or_else(String::new, |p| p.date.clone()));
    // Portfolio, SPY and their difference, in percent.
    let returns = Memo::new(move |_| {
        active.with(|p| {
            let (portfolio, spy) = p.as_ref().map_or((0.0, 0.0), |p| (p.portfolio, p.spy));
            [portfolio, spy, portfolio - spy].map(|n| signed(n * 100.0))
        })
    });
    let value = move |i: usize| returns.with(|r| r[i].clone());
    let path = move |pick: fn(&PerformanceLayout) -> &String| {
        layout.with(|l| l.as_ref().map_or_else(String::new, |l| pick(l).clone()))
    };
    let position = move |event: &PointerEvent| {
        let rect = event_target::<web_sys::Element>(event).get_bounding_client_rect();
        let at = (pointer_position(event).0 - rect.left()) / rect.width() * 100.0;
        cursor.set(layout.with_untracked(|l| Some(l.as_ref()?.nearest(at))));
    };
    let marker = move || {
        cursor.get()?;
        let point = active.get()?;
        layout.with(|l| {
            let l = l.as_ref()?;
            Some(view! {
                <div class="performance-cursor" style=format!("left:{}%", l.x(index.get()))>
                    <i style=format!("top:{}%", l.y(point.portfolio))></i>
                    <i style=format!("top:{}%", l.y(point.spy))></i>
                </div>
            })
        })
    };
    view! {
        <div
            class="performance-summary"
            title=move || {
                format!(
                    "Maximum unpriced allocation at rebalance: {:.2}%",
                    max_cash.get() * 100.0,
                )
            }
        >
            <span>"Est. portfolio " <b class="num">{move || value(0)} "%"</b></span>
            <span>"SPY " <b class="num">{move || value(1)} "%"</b></span>
            <span class="num">{move || value(2)} " pp"</span>
            <time class="num" datetime=date>
                {move || {
                    let time = estimate_time.get().filter(|_| index.get() == last.get())?;
                    let time = time.get(11..16).unwrap_or("—").to_string();
                    Some(
                        view! {
                            <span title=format!("IEX estimate checked at {time} UTC")>"IEX · "</span>
                        },
                    )
                }}
                {date}
            </time>
        </div>
        <div class="performance-plot">
            <Axes layout/>
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
                <path d=move || path(|l| &l.spy) stroke="var(--spy-line)"></path>
                <path d=move || path(|l| &l.portfolio) stroke="var(--portfolio-line)"></path>
            </svg>
            {marker}
            <input
                type="range"
                min="0"
                max=move || last.get()
                prop:value=move || index.get().to_string()
                aria-label="Inspect daily performance"
                aria-valuetext=move || {
                    format!(
                        "{}, portfolio {}%, SPY {}%, difference {} percentage points",
                        date(),
                        value(0),
                        value(1),
                        value(2),
                    )
                }
                on:input=move |event| cursor.set(event_target_value(&event).parse().ok())
                on:pointermove=move |event| position(&event)
                on:pointerdown=move |event| {
                    event.prevent_default();
                    let _ = event_target::<web_sys::HtmlElement>(&event).focus();
                    position(&event);
                }
                on:pointerleave=move |_| cursor.set(None)
                on:blur=move |_| cursor.set(None)
            />
        </div>
    }
}

#[component]
fn Axes(layout: Signal<Option<PerformanceLayout>>) -> impl IntoView {
    let node = NodeRef::<svg::Svg>::new();
    let size = RwSignal::new((0.0, 0.0));
    Effect::new(move || {
        if let Some(node) = node.get() {
            observe_size(&node, move |width, height| {
                size.try_set((width, height));
            });
        }
    });
    let dates = move || {
        let (width, height) = size.get();
        if width == 0.0 {
            return None;
        }
        layout.with(|l| {
            let l = l.as_ref()?;
            let labels = l.labeled_sessions(((width / 105.0) as usize).clamp(1, 4));
            let end = labels.len() - 1;
            let ticks = labels
                .into_iter()
                .enumerate()
                .map(|(i, session)| {
                    let anchor = match i {
                        0 => "start",
                        i if i == end => "end",
                        _ => "middle",
                    };
                    let x = l.x(session) / 100.0 * width;
                    view! {
                        <g class="tick" transform=format!("translate({x},0)")>
                            <text fill="currentColor" y="6" dy="0.71em" text-anchor=anchor>
                                {l.date_label(session)}
                            </text>
                        </g>
                    }
                })
                .collect_view();
            Some(view! { <g transform=format!("translate(0,{height})")>{ticks}</g> })
        })
    };
    let returns = move || {
        let (width, height) = size.get();
        if width == 0.0 {
            return None;
        }
        layout.with(|l| {
            let l = l.as_ref()?;
            let ticks = l
                .ticks(((height / 24.0) as usize).clamp(2, 5))
                .into_iter()
                .map(|tick| {
                    let y = l.y(tick) / 100.0 * height;
                    view! {
                        <g class="tick" transform=format!("translate(0,{y})")>
                            <line x2=width></line>
                            <text fill="currentColor" x="-8" dy="0.32em" text-anchor="end">
                                {percent(tick)}
                            </text>
                        </g>
                    }
                })
                .collect_view();
            Some(view! { <g>{ticks}</g> })
        })
    };
    view! {
        <svg node_ref=node class="performance-axes num" aria-hidden="true">
            {dates}
            {returns}
        </svg>
    }
}

#[component]
fn Guide(period: RwSignal<&'static str>, points: Memo<Vec<Point>>) -> impl IntoView {
    let dialog = NodeRef::<html::Dialog>::new();
    let last = Memo::new(move |_| points.with(|p| p.last().cloned()));
    let example = move || {
        last.get().map(|last| {
            view! {
                <section class="bg-muted rounded-lg p-3">
                    <h3>
                        "What would $10,000 be worth? · "
                        <span class="num">{move || period.get()}</span>
                    </h3>
                    <dl class="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1">
                        <dt>"Est. portfolio"</dt>
                        <dd class="num">{percent(last.portfolio)}</dd>
                        <dd class="num">{money(10_000.0 * (1.0 + last.portfolio))}</dd>
                        <dt>"SPY"</dt>
                        <dd class="num">{percent(last.spy)}</dd>
                        <dd class="num">{money(10_000.0 * (1.0 + last.spy))}</dd>
                    </dl>
                    <p>
                        "As of " <span class="num">{last.date.clone()}</span>
                        ", the difference in returns was "
                        <strong class="num">
                            {format!("{:.2} pp", (last.portfolio - last.spy) * 100.0)}
                        </strong> "."
                    </p>
                </section>
            }
        })
    };
    view! {
        <button
            type="button"
            class="info"
            aria-label="How to read portfolio performance"
            aria-haspopup="dialog"
            on:click=move |_| {
                if let Some(dialog) = dialog.get_untracked() {
                    let _ = dialog.show_modal();
                }
            }
        >
            <IconView icon=Icon::Info size=16/>
        </button>
        <dialog node_ref=dialog class="performance-guide" aria-labelledby="guide-title">
            <form method="dialog" class="float-right">
                <button type="submit" class="info" aria-label="Close guide">
                    <IconView icon=Icon::Close size=18/>
                </button>
            </form>
            <h2 id="guide-title">"How to read portfolio performance"</h2>
            <p>
                "The " <strong class="text-(--portfolio-line)">"royal blue line"</strong>
                " follows a simulated portfolio based on Berkshire Hathaway’s public stock holdings. The "
                <strong class="text-[#606469]">"gray line"</strong>
                " follows SPY, a fund that tracks the S&P 500 index."
            </p>
            {example}
            <h3>"What does “pp” mean?"</h3>
            <p>
                "Percentage points measure the gap between the two returns. Subtract SPY’s return from the portfolio’s. A positive gap means the portfolio finished ahead; a negative gap means SPY did."
            </p>
            <h3>"How do I compare dates?"</h3>
            <p>
                "Dates run left to right. Both lines start at 0%. The vertical axis shows cumulative return: divide the value on a given day by the starting value, subtract one and express the result as a percentage. A 5Y return covers all five years."
            </p>
            <p>
                "M means months, Y means years and YTD starts at the previous year’s final close. Each label on the time axis is a trading day. The range is independent of the selected quarter. Hover or use the arrow keys to compare declines and recoveries on the same day."
            </p>
            <p>
                "An IEX label marks an estimate updated every minute during trading. It applies IEX price changes to the previous close’s simulated weights. Missing quotes keep their last values. Adjusted closing prices replace the estimate after the session."
            </p>
            <h3>"How is the portfolio estimated?"</h3>
            <p>
                "Berkshire can file Form 13F up to 45 days after quarter-end. The model adopts the reported weights at the first market close after each filing date to avoid using information before it was public. Between filings, weights drift with adjusted prices from Alpaca, which account for dividends and stock splits."
            </p>
            <p>
                "Actual returns can differ. The filings omit cash, private businesses and other assets, and do not reveal exact trade dates or prices. The simulation excludes fees and taxes. Missing prices at rebalancing leave that allocation in cash; later gaps use the last known price."
            </p>
        </dialog>
    }
}
