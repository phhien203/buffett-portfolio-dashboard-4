//! Every sector's share of the portfolio, quarter by quarter.

use leptos::prelude::*;
use leptos::wasm_bindgen::JsCast;
use leptos::{ev, html, svg};

use super::dashboard::use_open_quarter;
use super::ui::{Card, CardContent, CardDescription, CardFooter, CardHeader};
use crate::browser::{observe_size, pointer_position};
use crate::format::percent;
use crate::history::HistoryLayout;
use crate::model::{History, HistoryQuarter, Sector, quarter_label, sector_color};

#[component]
pub fn HistoryHeader() -> impl IntoView {
    view! {
        <CardHeader>
            <div class="cap">"QUARTER BY QUARTER"</div>
            <h2>"How has the portfolio changed?"</h2>
            <CardDescription>
                "Each band shows a sector’s share of the portfolio. Select a quarter to view its breakdown."
            </CardDescription>
        </CardHeader>
    }
}

/// A box in viewport pixels that the tooltip points at.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Anchor {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
struct Tip {
    quarter: usize,
    /// Index of the sector under the pointer; the others fade.
    sector: Option<usize>,
    anchor: Anchor,
}

/// Size of the chart before it is measured.
const DEFAULT_SIZE: (f64, f64) = (720.0, 390.0);

#[component]
pub fn HistoryChart(
    history: History,
    /// Date of the quarter shown in the breakdown.
    current: Memo<String>,
) -> impl IntoView {
    let missing = history.missing;
    let sectors = history.sectors.clone();
    let label = format!(
        "Share of portfolio by sector, {} to {}",
        history
            .quarters
            .first()
            .map_or_else(String::new, |q| quarter_label(&q.date)),
        history
            .quarters
            .last()
            .map_or_else(String::new, |q| quarter_label(&q.date)),
    );
    let history = StoredValue::new(history);
    let size = RwSignal::new(DEFAULT_SIZE);
    let layout = Memo::new(move |_| history.with_value(|h| HistoryLayout::new(h, size.get())));
    let tip = RwSignal::new(None::<Tip>);
    let highlight = Memo::new(move |_| tip.get().and_then(|t| t.sector));

    let chart = NodeRef::<svg::Svg>::new();
    Effect::new(move || {
        if let Some(chart) = chart.get() {
            observe_size(&chart, move |width, height| {
                if width > 60.0 && height > 36.0 {
                    size.try_set((width, height));
                }
            });
        }
    });
    let handle_pointer = move |event: ev::PointerEvent| {
        let Some(matrix) = chart
            .get_untracked()
            .and_then(|chart| {
                chart
                    .dyn_ref::<web_sys::SvgGraphicsElement>()?
                    .get_screen_ctm()
            })
            .and_then(|matrix| matrix.inverse().ok())
        else {
            return;
        };
        let (x, y) = pointer_position(&event);
        let (a, b, c, d) = (matrix.a(), matrix.b(), matrix.c(), matrix.d());
        let (quarter, sector) = layout.with_untracked(|layout| {
            layout.hit(
                f64::from(a) * x + f64::from(c) * y + f64::from(matrix.e()),
                f64::from(b) * x + f64::from(d) * y + f64::from(matrix.f()),
            )
        });
        tip.set(Some(Tip {
            quarter,
            sector,
            anchor: Anchor {
                x,
                y,
                width: 0.0,
                height: 0.0,
            },
        }));
    };
    let current_index = Memo::new(move |_| {
        current.with(|date| history.with_value(|h| h.quarters.iter().position(|q| q.date == *date)))
    });
    let vertical_line = move |class: &'static str, index: usize| {
        layout.with(|l| {
            view! {
                <line
                    class=class
                    x1=l.x(index)
                    x2=l.x(index)
                    y1=HistoryLayout::TOP
                    y2=HistoryLayout::TOP + l.plot_height()
                ></line>
            }
        })
    };
    let bands = sectors
        .iter()
        .enumerate()
        .map(|(index, sector)| {
            view! {
                <path
                    class="band"
                    d=move || layout.with(|l| l.bands[index].clone())
                    fill=sector_color(&sector.code)
                    opacity=move || {
                        if highlight.get().is_some_and(|h| h != index) { "0.27" } else { "1" }
                    }
                ></path>
            }
        })
        .collect_view();
    let legend = sectors
        .iter()
        .enumerate()
        .rev()
        .map(|(index, sector)| {
            view! {
                <li data-active=move || (highlight.get() == Some(index)).then_some("true")>
                    <i style=format!("background:{}", sector_color(&sector.code))></i>
                    {sector.name.clone()}
                </li>
            }
        })
        .collect_view();
    view! {
        <Card>
            <HistoryHeader/>
            <CardContent class="history">
                <svg
                    node_ref=chart
                    viewBox=move || layout.with(|l| format!("0 0 {} {}", l.width, l.height))
                    aria-label=label
                    on:pointermove=handle_pointer
                    on:pointerleave=move |_| tip.set(None)
                >
                    {move || axes(layout)}
                    {bands}
                    {move || current_index.get().map(|index| vertical_line("current", index))}
                    {move || tip.get().map(|tip| vertical_line("cursor", tip.quarter))}
                    <QuarterLinks history layout current=current_index tip/>
                </svg>
                <ul class="history-legend" aria-label="Sectors">
                    {legend}
                </ul>
                <HistoryTooltip history tip/>
            </CardContent>
            {(missing > 0)
                .then(|| {
                    let (noun, verb) = if missing == 1 {
                        ("quarter", "is")
                    } else {
                        ("quarters", "are")
                    };
                    view! {
                        <CardFooter>
                            <p class="note">
                                {format!(
                                    "{missing} {noun} could not be loaded and {verb} left out of this chart.",
                                )}
                            </p>
                        </CardFooter>
                    }
                })}
        </Card>
    }
}

fn axes(layout: Memo<HistoryLayout>) -> impl IntoView {
    layout.with(|l| {
        let ticks = l
            .ticks
            .iter()
            .map(|tick| {
                let y = l.y(*tick);
                view! {
                    <g class="tick">
                        <line
                            x1=HistoryLayout::LEFT
                            x2=l.width - HistoryLayout::RIGHT
                            y1=y
                            y2=y
                        ></line>
                        <text x=HistoryLayout::LEFT - 8.0 y=y dy="0.32em" text-anchor="end">
                            {percent(*tick)}
                        </text>
                    </g>
                }
            })
            .collect_view();
        let years = l
            .years
            .iter()
            .map(|(index, year)| {
                view! {
                    <text class="tick" x=l.x(*index) y=l.height - 8.0 text-anchor="middle">
                        {*year}
                    </text>
                }
            })
            .collect_view();
        view! {
            {ticks}
            {years}
        }
    })
}

/// One full-height link per quarter: the click target for the pointer and a
/// tab stop for the keyboard.
#[component]
fn QuarterLinks(
    history: StoredValue<History>,
    layout: Memo<HistoryLayout>,
    /// Index of the quarter shown in the breakdown.
    current: Memo<Option<usize>>,
    tip: RwSignal<Option<Tip>>,
) -> impl IntoView {
    let open_quarter = use_open_quarter();
    let dates: Vec<String> =
        history.with_value(|h| h.quarters.iter().map(|q| q.date.clone()).collect());
    dates
        .into_iter()
        .enumerate()
        .map(|(index, date)| {
            let open_quarter = open_quarter.clone();
            let href = format!("/?quarter={date}");
            let label = format!("{}: View this quarter.", quarter_label(&date));
            view! {
                <g>
                    <a
                        href=href
                        aria-label=label
                        aria-current=move || (current.get() == Some(index)).then_some("true")
                        on:click=move |event: ev::MouseEvent| {
                            // Leave new-tab and new-window clicks to the browser.
                            if event.ctrl_key() || event.meta_key() || event.shift_key() {
                                return;
                            }
                            event.prevent_default();
                            open_quarter(&date);
                        }
                        on:focus=move |event| {
                            let rect = event_target::<web_sys::Element>(&event)
                                .get_bounding_client_rect();
                            tip.set(
                                Some(Tip {
                                    quarter: index,
                                    sector: None,
                                    anchor: Anchor {
                                        x: rect.x(),
                                        y: rect.y(),
                                        width: rect.width(),
                                        height: rect.height(),
                                    },
                                }),
                            );
                        }
                        on:blur=move |_| tip.set(None)
                    >
                        <rect
                            x=move || layout.with(|l| l.x(index) - l.step / 2.0)
                            y=HistoryLayout::TOP
                            width=move || layout.with(|l| l.step)
                            height=move || layout.with(HistoryLayout::plot_height)
                        ></rect>
                    </a>
                </g>
            }
        })
        .collect_view()
}

fn tooltip_rows(
    quarter: &HistoryQuarter,
    sectors: &[Sector],
    tip: RwSignal<Option<Tip>>,
) -> impl IntoView + use<> {
    // Listed top first, like the chart.
    let rows = sectors
        .iter()
        .enumerate()
        .rev()
        .filter_map(|(index, sector)| {
            let value = quarter
                .values
                .get(&sector.code)
                .copied()
                .filter(|v| *v > 0.0)?;
            let dimmed = move || tip.with(|t| t.and_then(|t| t.sector).is_some_and(|s| s != index));
            Some(view! {
                <span
                    class="flex items-center gap-1.5 data-dimmed:opacity-60"
                    data-dimmed=move || dimmed().then_some("true")
                >
                    <i
                        class="size-2 rounded-full"
                        style=format!("background:{}", sector_color(&sector.code))
                    ></i>
                    {sector.name.clone()}
                    <span class="num ml-auto pl-3">{percent(value / quarter.total)}</span>
                </span>
            })
        })
        .collect_view();
    view! {
        <span class="num font-semibold">{quarter_label(&quarter.date)}</span>
        {rows}
    }
}

/// Distances in pixels from the anchor and from the viewport's edges.
const TOOLTIP_OFFSET: f64 = 12.0;
const VIEWPORT_MARGIN: f64 = 8.0;
const ARROW_SIZE: f64 = 10.0;

#[derive(Clone, Copy, Debug, PartialEq)]
struct Placement {
    left: f64,
    top: f64,
    is_below: bool,
    /// Where the arrow points, from the tooltip's left edge.
    arrow: f64,
}

/// Places a tooltip above its anchor, or below when it does not fit, and keeps
/// it inside the viewport.
fn place(anchor: Anchor, (width, height): (f64, f64), viewport: (f64, f64)) -> Placement {
    let fit = |at: f64, size: f64, available: f64| {
        at.min(available - VIEWPORT_MARGIN - size)
            .max(VIEWPORT_MARGIN)
    };
    let center = anchor.x + anchor.width / 2.0;
    let left = fit(center - width / 2.0, width, viewport.0);
    let above = anchor.y - TOOLTIP_OFFSET - height;
    let below = anchor.y + anchor.height + TOOLTIP_OFFSET;
    let fits_below = below + height <= viewport.1 - VIEWPORT_MARGIN;
    let is_below = above < VIEWPORT_MARGIN && fits_below;
    let top = if is_below { below } else { above };
    Placement {
        left: left.round(),
        top: fit(top, height, viewport.1).round(),
        is_below,
        arrow: (center - left).clamp(ARROW_SIZE, width - ARROW_SIZE),
    }
}

#[component]
fn HistoryTooltip(history: StoredValue<History>, tip: RwSignal<Option<Tip>>) -> impl IntoView {
    let node = NodeRef::<html::Div>::new();
    let quarter = Memo::new(move |_| tip.get().map(|t| t.quarter));
    let open = Memo::new(move |_| quarter.get().is_some());
    // A manual popover sits in the top layer, so the card cannot clip it.
    Effect::new(move || {
        if let Some(node) = node.get() {
            let _ = node.show_popover();
        }
    });
    Effect::new(move || {
        let (Some(node), Some(tip)) = (node.get(), tip.get()) else {
            return;
        };
        let rect = node.get_bounding_client_rect();
        let size = (rect.width(), rect.height());
        let viewport = document().document_element().map_or((0.0, 0.0), |root| {
            (
                f64::from(root.client_width()),
                f64::from(root.client_height()),
            )
        });
        let Placement {
            left,
            top,
            is_below,
            arrow,
        } = place(tip.anchor, size, viewport);
        let style = web_sys::HtmlElement::style(&node);
        let _ = style.set_property("inset", &format!("{top}px auto auto {left}px"));
        let _ = style.set_property("--arrow", &format!("{}px", arrow - ARROW_SIZE / 2.0));
        let _ = node.set_attribute("data-side", if is_below { "bottom" } else { "top" });
    });
    let escape = window_event_listener(ev::keydown, move |event| {
        if event.key() == "Escape" && tip.with_untracked(Option::is_some) {
            tip.set(None);
        }
    });
    on_cleanup(move || escape.remove());
    view! {
        <Show when=move || open.get()>
            <div
                node_ref=node
                role="tooltip"
                popover="manual"
                class="bg-foreground text-background group/tooltip pointer-events-none fixed m-0 inline-flex w-fit max-w-xs flex-col items-stretch gap-0.5 rounded-md px-3 py-1.5 text-xs"
            >
                {move || {
                    let index = quarter.get()?;
                    history
                        .with_value(|h| {
                            Some(tooltip_rows(h.quarters.get(index)?, &h.sectors, tip))
                        })
                }}
                <div
                    aria-hidden="true"
                    class="bg-foreground absolute left-(--arrow) size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] group-data-[side=bottom]/tooltip:top-1 group-data-[side=top]/tooltip:-bottom-2.5"
                ></div>
            </div>
        </Show>
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn point(x: f64, y: f64) -> Anchor {
        Anchor {
            x,
            y,
            width: 0.0,
            height: 0.0,
        }
    }

    #[test]
    fn places_the_tooltip_above_and_keeps_it_on_screen() {
        let size = (200.0, 100.0);
        let viewport = (1000.0, 800.0);
        let at = |x, y| {
            let p = place(point(x, y), size, viewport);
            (p.left, p.top, p.is_below, p.arrow)
        };
        assert_eq!(at(500.0, 400.0), (400.0, 288.0, false, 100.0));
        assert_eq!(at(50.0, 50.0), (8.0, 62.0, true, 42.0));
        assert_eq!(at(995.0, 790.0), (792.0, 678.0, false, 190.0));
        // Too tall for either side.
        let tall = place(point(500.0, 100.0), (200.0, 300.0), (1000.0, 350.0));
        assert_eq!((tall.top, tall.is_below), (8.0, false));
    }
}
