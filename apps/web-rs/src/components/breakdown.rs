//! The two-ring chart of sectors and companies.

use leptos::ev::KeyboardEvent;
use leptos::leptos_dom::helpers::{
    AnimationFrameRequestHandle, request_animation_frame_with_handle,
};
use leptos::prelude::*;

use super::legend::{Legend, LegendCompany, LegendItem, LegendSector};
use super::ui::{Card, CardContent, CardDescription, CardFooter, CardHeader};
use crate::browser::prefers_reduced_motion;
use crate::d3::{Angles, FULL_CIRCLE, arc, pie};
use crate::format::{compact, money, percent};
use crate::model::{Company, Industry, company_shades, sector_color};

/// The sector, and possibly company, under the pointer.
#[derive(Clone, Debug, PartialEq)]
pub struct Hover {
    pub code: String,
    pub company: Option<String>,
}

const ZOOM_MS: f64 = 480.0;
const FADED: &str = "0.27";

fn layout(industries: &[Industry], selected: Option<&str>) -> Vec<Angles> {
    let values = industries.iter().map(|g| match selected {
        Some(code) if code != g.code => 0.0,
        _ => g.value,
    });
    pie(values, FULL_CIRCLE)
}

/// Zooms into one sector at a time by animating the ring's angles.
#[derive(Clone, Copy)]
struct Zoom {
    industries: StoredValue<Vec<Industry>>,
    selected: RwSignal<Option<String>>,
    angles: RwSignal<Vec<Angles>>,
    frame: StoredValue<Option<AnimationFrameRequestHandle>>,
}

impl Zoom {
    fn new(industries: StoredValue<Vec<Industry>>) -> Self {
        let zoom = Self {
            industries,
            selected: RwSignal::new(None),
            angles: RwSignal::new(industries.with_value(|g| layout(g, None))),
            frame: StoredValue::new(None),
        };
        on_cleanup(move || zoom.cancel());
        zoom
    }

    fn cancel(self) {
        if let Some(handle) = self.frame.try_get_value().flatten() {
            handle.cancel();
        }
    }

    /// Opens a sector, or closes it when it is already open.
    fn toggle(self, code: &str) {
        self.cancel();
        let next = self
            .selected
            .with_untracked(|s| s.as_deref() != Some(code))
            .then(|| code.to_string());
        let target = self.industries.with_value(|g| layout(g, next.as_deref()));
        self.selected.set(next);
        if prefers_reduced_motion() {
            self.angles.set(target);
            return;
        }
        // Start from the visible angles so a second click can reverse
        // mid-animation.
        let from = self.angles.get_untracked();
        self.animate(from, target, js_sys::Date::now());
    }

    fn animate(self, from: Vec<Angles>, target: Vec<Angles>, start: f64) {
        let handle = request_animation_frame_with_handle(move || {
            let t = ((js_sys::Date::now() - start) / ZOOM_MS).clamp(0.0, 1.0);
            if t == 1.0 {
                self.angles.try_set(target);
                return;
            }
            let eased = t * t * (3.0 - 2.0 * t);
            let mix = |a: f64, b: f64| a + (b - a) * eased;
            let angles = from
                .iter()
                .zip(&target)
                .map(|(a, b)| Angles {
                    start: mix(a.start, b.start),
                    end: mix(a.end, b.end),
                })
                .collect();
            // `try_set` hands the value back when the chart is gone.
            if self.angles.try_set(angles).is_none() {
                self.animate(from, target, start);
            }
        });
        self.frame.try_update_value(|frame| *frame = handle.ok());
    }
}

#[component]
pub fn BreakdownHeader(#[prop(into)] title: Signal<String>) -> impl IntoView {
    view! {
        <CardHeader>
            <div class="cap">"PORTFOLIO BREAKDOWN"</div>
            <h2>{title}</h2>
            <CardDescription>
                "The outer ring shows sectors. The inner ring shows companies. A wider slice means a larger investment."
            </CardDescription>
        </CardHeader>
    }
}

fn label(name: &str, value: f64, of: f64, whole: &str) -> String {
    let share = if of > 0.0 { value / of } else { 0.0 };
    format!("{name}: {} · {} of {whole}", money(value), percent(share))
}

fn legend_sector(g: &Industry, total: f64) -> LegendSector {
    let color = sector_color(&g.code);
    let share = |value: f64, of: f64| percent(if of > 0.0 { value / of } else { 0.0 });
    LegendSector {
        code: g.code.clone(),
        item: LegendItem {
            name: g.name.clone(),
            title: label(&g.name, g.value, total, "the reported portfolio"),
            value: g.value,
            share: share(g.value, total),
            color: color.to_string(),
        },
        companies: g
            .companies
            .iter()
            .zip(company_shades(color, &g.companies))
            .map(|(c, color)| LegendCompany {
                name: c.name.clone(),
                title: label(&c.name, c.value, g.value, "this sector"),
                value: c.value,
                share: share(c.value, g.value),
                color,
            })
            .collect(),
    }
}

#[component]
pub fn Breakdown(industries: Vec<Industry>) -> impl IntoView {
    let total: f64 = industries.iter().map(|g| g.value).sum();
    let sectors: Vec<_> = industries.iter().map(|g| legend_sector(g, total)).collect();
    let industries = StoredValue::new(industries);
    let zoom = Zoom::new(industries);
    let selected = zoom.selected;
    let hover = RwSignal::new(None::<Hover>);
    let toggle = move |code: &str| {
        zoom.toggle(code);
        hover.set(None);
    };
    // The open sector's name and value.
    let focus = Memo::new(move |_| {
        let code = selected.get()?;
        industries.with_value(|groups| {
            let g = groups.iter().find(|g| g.code == code)?;
            Some((g.name.clone(), g.value))
        })
    });
    let title = Signal::derive(move || {
        focus.get().map_or_else(
            || "Where is the money invested?".to_string(),
            |(name, _)| name,
        )
    });
    let slices = industries.with_value(|groups| {
        groups
            .iter()
            .enumerate()
            .map(|(index, g)| {
                let industry = StoredValue::new(g.clone());
                let visible =
                    Memo::new(move |_| zoom.angles.with(|a| a[index].end > a[index].start));
                view! {
                    <Show when=move || visible.get()>
                        <SectorSlice
                            industry=industry.get_value()
                            angles=Signal::derive(move || zoom.angles.with(|a| a[index]))
                            selected
                            hover
                            total
                            on_toggle=toggle
                        />
                    </Show>
                }
            })
            .collect_view()
    });
    view! {
        <Card>
            <BreakdownHeader title/>
            <CardContent class="chart-grid">
                // Leave 2 units beyond the 169 radius for the focus stroke.
                <svg
                    viewBox="-171 -171 342 342"
                    aria-label="Portfolio value by sector and company"
                >
                    {slices}
                    <text text-anchor="middle" y="-3" class="center-value num">
                        {move || compact(focus.get().map_or(total, |(_, value)| value))}
                    </text>
                    <text text-anchor="middle" y="18" class="center-note">
                        {move || {
                            if focus.with(Option::is_some) { "Sector value" } else { "Reported value" }
                        }}
                    </text>
                </svg>
                <div>
                    <div class="cap">"SECTORS · VALUE · PORTFOLIO SHARE"</div>
                    <Legend sectors selected hover on_select=toggle/>
                </div>
            </CardContent>
            <Show when=move || focus.with(Option::is_some)>
                <CardFooter>
                    <p class="note">"Select the sector again to return to all sectors."</p>
                </CardFooter>
            </Show>
        </Card>
    }
}

#[component]
fn SectorSlice(
    industry: Industry,
    angles: Signal<Angles>,
    selected: RwSignal<Option<String>>,
    hover: RwSignal<Option<Hover>>,
    total: f64,
    on_toggle: impl Fn(&str) + Copy + 'static,
) -> impl IntoView {
    let color = sector_color(&industry.code);
    let shades = company_shades(color, &industry.companies);
    let code = StoredValue::new(industry.code.clone());
    let is_open = move || selected.with(|s| code.with_value(|c| s.as_ref() == Some(c)));
    let is_closing = Memo::new(move |_| selected.with(Option::is_some) && !is_open());
    // The label compares with the open sector while one is open.
    let (name, value) = (industry.name.clone(), industry.value);
    let sector_label = move || {
        if is_open() && value != total {
            label(&name, value, value, "this sector")
        } else {
            label(&name, value, total, "the reported portfolio")
        }
    };
    let values: StoredValue<Vec<f64>> =
        StoredValue::new(industry.companies.iter().map(|c| c.value).collect());
    let company_angles =
        Memo::new(move |_| values.with_value(|v| pie(v.iter().copied(), angles.get())));
    let companies = industry
        .companies
        .into_iter()
        .zip(shades)
        .enumerate()
        .map(|(index, (Company { name, .. }, shade))| {
            let company = StoredValue::new(name);
            let faded = move || {
                hover.with(|h| {
                    h.as_ref().is_some_and(|h| {
                        code.with_value(|c| h.code == *c)
                            && h.company
                                .as_ref()
                                .is_some_and(|active| company.with_value(|name| active != name))
                    })
                })
            };
            view! {
                <path
                    d=move || company_angles.with(|a| arc(81.0, 128.0, a[index]))
                    fill=shade
                    opacity=move || if faded() { FADED } else { "1" }
                    on:mouseenter=move |_| {
                        hover
                            .set(
                                Some(Hover {
                                    code: code.get_value(),
                                    company: Some(company.get_value()),
                                }),
                            )
                    }
                ></path>
            }
        })
        .collect_view();
    let faded = move || {
        hover.with(|h| {
            h.as_ref()
                .is_some_and(|h| code.with_value(|c| h.code != *c))
        })
    };
    let toggle = move || code.with_value(|code| on_toggle(code));
    let handle_key = move |event: KeyboardEvent| {
        if matches!(event.key().as_str(), "Enter" | " ") {
            event.prevent_default();
            toggle();
        }
    };
    view! {
        <g
            aria-hidden=move || is_closing.get().then_some("true")
            pointer-events=move || is_closing.get().then_some("none")
            opacity=move || if faded() { FADED } else { "1" }
            on:mouseleave=move |_| hover.set(None)
        >
            <path
                role="button"
                aria-label=sector_label
                tabindex=move || if is_closing.get() { "-1" } else { "0" }
                d=move || arc(128.0, 169.0, angles.get())
                fill=color
                on:click=move |_| toggle()
                on:mouseenter=move |_| {
                    hover
                        .set(
                            Some(Hover {
                                code: code.get_value(),
                                company: None,
                            }),
                        )
                }
                on:keydown=handle_key
            ></path>
            {companies}
        </g>
    }
}
