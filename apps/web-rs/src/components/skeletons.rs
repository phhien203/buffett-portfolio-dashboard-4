//! Placeholders that mirror the loaded layout, so the dashboard does not jump
//! when data arrives. Each one carries a visually hidden status for screen
//! readers.

use leptos::prelude::*;

use super::breakdown::BreakdownHeader;
use super::history::HistoryHeader;
use super::ui::{Card, CardContent, CardDescription, CardHeader, Skeleton};

pub const METRIC_LABELS: [&str; 3] = [
    "Reported investments",
    "Companies reported",
    "Quarter ended",
];

#[component]
fn BreakdownSkeleton() -> impl IntoView {
    view! {
        <Card>
            <BreakdownHeader title="Where is the money invested?"/>
            <CardContent class="chart-grid">
                <svg viewBox="-171 -171 342 342" aria-hidden="true">
                    <g class="fill-none stroke-current text-[#415950]/12 motion-safe:animate-pulse">
                        <circle r="150" stroke-width="38"></circle>
                        <circle r="104" stroke-width="50" opacity="0.7"></circle>
                    </g>
                </svg>
                <div class="gap-2">
                    <Skeleton class="h-3 w-3/4"/>
                    {std::array::from_fn::<_, 8, _>(|_| {
                        view! {
                            <div class="flex items-center gap-2">
                                <Skeleton class="size-3 shrink-0"/>
                                <Skeleton class="h-3.5 flex-1"/>
                                <Skeleton class="h-3.5 w-1/5"/>
                            </div>
                        }
                    })}
                </div>
            </CardContent>
        </Card>
    }
}

#[component]
pub fn HistorySkeleton() -> impl IntoView {
    view! {
        <Card>
            <HistoryHeader/>
            <CardContent class="history">
                <output class="sr-only">"Loading every quarter…"</output>
                <Skeleton class="size-full rounded-lg"/>
                <div class="history-legend">
                    {std::array::from_fn::<
                        _,
                        8,
                        _,
                    >(|_| view! { <Skeleton class="h-4 w-20"/> })}
                </div>
            </CardContent>
        </Card>
    }
}

#[component]
pub fn PerformanceSkeleton() -> impl IntoView {
    view! {
        <output class="sr-only">"Loading adjusted closing prices…"</output>
        <div class="performance-summary gap-3">
            <Skeleton class="h-4 w-1/4"/>
            <Skeleton class="h-4 w-1/5"/>
            <Skeleton class="ml-auto h-4 w-1/6"/>
        </div>
        <Skeleton class="performance-plot rounded-lg"/>
    }
}

/// Fixed bar sizes (share of half the track, negative for a loss).
const MOVER_BARS: [f64; 8] = [-0.9, 0.35, -0.3, -0.25, 0.2, -0.15, -0.12, 0.1];

#[component]
pub fn MoversSkeleton() -> impl IntoView {
    view! {
        <output class="sr-only">"Loading market data…"</output>
        <div class="market-status">
            <Skeleton class="h-5 w-20 rounded-full"/>
            <Skeleton class="h-3.5 flex-1"/>
        </div>
        <ol aria-hidden="true">
            {MOVER_BARS
                .map(|size| {
                    let side = if size < 0.0 { "right" } else { "left" };
                    let style = format!("{side}:50%;width:{}%", size.abs() * 50.0);
                    view! {
                        <li>
                            <div class="flex min-w-0 items-center gap-1.5">
                                <Skeleton class="size-2 shrink-0 rounded-xs"/>
                                <Skeleton class="h-[0.9em] w-3/4"/>
                            </div>
                            <div class="movement-track">
                                <Skeleton class="absolute h-[57%] max-h-5" style/>
                            </div>
                        </li>
                    }
                })}
        </ol>
    }
}

/// Stands in for the whole dashboard while Berkshire’s report loads.
#[component]
pub fn DashboardSkeleton() -> impl IntoView {
    view! {
        <output class="sr-only">"Loading Berkshire’s report…"</output>
        <div class="controls">
            <Skeleton class="h-8 w-36 rounded-lg"/>
        </div>
        <div class="metrics">
            {METRIC_LABELS
                .map(|label| {
                    view! {
                        <Card>
                            <CardHeader>
                                <CardDescription>{label}</CardDescription>
                                <Skeleton class="mx-auto my-1 h-[1.1em] w-2/3 text-[clamp(0.9rem,1.25vw,1.35rem)]"/>
                            </CardHeader>
                        </Card>
                    }
                })}
        </div>
        <div class="dashboard">
            <BreakdownSkeleton/>
            <HistorySkeleton/>
            <Card class="performance">
                <div class="performance-heading">
                    <h2>"How has the portfolio performed?"</h2>
                </div>
                <PerformanceSkeleton/>
            </Card>
            <Card class="movers">
                <h2>"Who moved the portfolio today?"</h2>
                <MoversSkeleton/>
            </Card>
        </div>
    }
}
