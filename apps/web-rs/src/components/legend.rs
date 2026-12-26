//! Accordion of sectors; the open one lists its companies.

use leptos::html;
use leptos::prelude::*;
use std::time::Duration;

use super::breakdown::Hover;
use super::ui::{Icon, IconView};
use crate::browser::prefers_reduced_motion;
use crate::format::market_value;

#[derive(Clone, Debug, PartialEq)]
pub struct LegendItem {
    pub name: String,
    pub title: String,
    pub value: f64,
    pub share: String,
    pub color: String,
}
pub type LegendCompany = LegendItem;

#[derive(Clone, Debug, PartialEq)]
pub struct LegendSector {
    pub code: String,
    pub item: LegendItem,
    pub companies: Vec<LegendCompany>,
}

#[component]
fn LegendRow(item: LegendItem) -> impl IntoView {
    view! {
        <i style=format!("background:{}", item.color)></i>
        <span class="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-1">
            <span class="wrap-anywhere">{item.name.clone()}</span>
            " "
            <span class="num flex flex-wrap items-baseline justify-end gap-x-2">
                <strong>{market_value(item.value)}</strong>
                " "
                <span class="text-muted-foreground min-w-[7ch] text-right text-xs font-medium">
                    {item.share.clone()}
                </span>
            </span>
            <span aria-hidden="true" class="col-span-2 h-1 rounded-full bg-[#eeece5]">
                <span
                    data-testid=format!("share-bar-{}", item.name)
                    class="block h-full rounded-full"
                    style=format!("background:{};width:{}", item.color, item.share)
                ></span>
            </span>
        </span>
    }
}

#[component]
pub fn Legend(
    sectors: Vec<LegendSector>,
    selected: RwSignal<Option<String>>,
    hover: RwSignal<Option<Hover>>,
    /// Called with the sector to open, or the open sector to close it.
    on_select: impl Fn(&str) + Copy + 'static,
) -> impl IntoView {
    view! {
        <div class="legend flex w-full flex-col" data-slot="accordion">
            {sectors
                .into_iter()
                .map(|sector| view! { <LegendSection sector selected hover on_select/> })
                .collect_view()}
        </div>
    }
}

#[component]
fn LegendSection(
    sector: LegendSector,
    selected: RwSignal<Option<String>>,
    hover: RwSignal<Option<Hover>>,
    on_select: impl Fn(&str) + Copy + 'static,
) -> impl IntoView {
    let title = sector.item.title.clone();
    let trigger_id = format!("sector-{}", sector.code);
    let panel_id = format!("companies-{}", sector.code);
    let label = format!(
        "Companies in {}, market value and share of sector",
        sector.item.name
    );
    let code = StoredValue::new(sector.code);
    let companies = StoredValue::new(sector.companies);
    let open = Memo::new(move |_| selected.with(|s| code.with_value(|c| s.as_ref() == Some(c))));
    // While a sector is open the others are locked; only the open one can be
    // pressed, to close it and return to all sectors.
    let locked = Memo::new(move |_| selected.with(Option::is_some) && !open.get());
    let active = move || {
        open.get()
            || hover.with(|h| {
                h.as_ref()
                    .is_some_and(|h| code.with_value(|c| h.code == *c))
            })
    };
    view! {
        <div
            data-slot="accordion-item"
            data-dimmed=move || locked.get().then_some("true")
            class="transition-opacity data-dimmed:opacity-40"
        >
            <h3 class="flex">
                <button
                    type="button"
                    id=trigger_id.clone()
                    title=title
                    class="group/trigger focus-visible:border-ring focus-visible:ring-ring/50 data-active:bg-muted relative flex flex-1 items-center justify-between gap-2 rounded-lg border border-transparent px-2 py-2 text-left text-sm font-semibold transition-all outline-none focus-visible:ring-3 aria-disabled:pointer-events-none"
                    aria-expanded=move || open.get().to_string()
                    aria-disabled=move || locked.get().then_some("true")
                    aria-controls={
                        let panel_id = panel_id.clone();
                        move || open.get().then(|| panel_id.clone())
                    }
                    data-active=move || active().then_some("true")
                    on:click=move |_| {
                        if !locked.get_untracked() {
                            code.with_value(|code| on_select(code));
                        }
                    }
                    on:mouseenter=move |_| {
                        if !locked.get_untracked() {
                            hover
                                .set(
                                    Some(Hover {
                                        code: code.get_value(),
                                        company: None,
                                    }),
                                );
                        }
                    }
                    on:mouseleave=move |_| hover.set(None)
                >
                    <LegendRow item=sector.item/>
                    <IconView
                        icon=Icon::ChevronDown
                        class="text-muted-foreground pointer-events-none ml-auto size-4 shrink-0 group-aria-expanded/trigger:hidden"
                    />
                    <IconView
                        icon=Icon::ChevronUp
                        class="text-muted-foreground pointer-events-none ml-auto hidden size-4 shrink-0 group-aria-expanded/trigger:inline"
                    />
                </button>
            </h3>
            <Panel open id=panel_id labelled_by=trigger_id>
                <ul class="pb-2.5" aria-label=label.clone()>
                    {companies
                        .get_value()
                        .into_iter()
                        .map(|company| view! { <CompanyRow company code hover/> })
                        .collect_view()}
                </ul>
            </Panel>
        </div>
    }
}

#[component]
fn CompanyRow(
    company: LegendCompany,
    code: StoredValue<String>,
    hover: RwSignal<Option<Hover>>,
) -> impl IntoView {
    let target = StoredValue::new(Hover {
        code: code.get_value(),
        company: Some(company.name.clone()),
    });
    let title = company.title.clone();
    let active = move || hover.with(|h| target.with_value(|t| h.as_ref() == Some(t)));
    view! {
        <li
            title=title
            data-active=move || active().then_some("true")
            on:pointerenter=move |_| hover.set(Some(target.get_value()))
            on:pointerleave=move |_| hover.set(None)
            class="data-active:bg-muted flex items-center gap-2 rounded-md py-2 pr-8 pl-6"
        >
            <LegendRow item=company/>
        </li>
    }
}

const PANEL_MS: u64 = 200;

/// Content that slides open, and stays in the page until it has slid shut.
#[component]
fn Panel(open: Memo<bool>, id: String, labelled_by: String, children: ChildrenFn) -> impl IntoView {
    let panel = NodeRef::<html::Div>::new();
    let present = RwSignal::new(false);
    // Whether the panel has already been measured since it was added.
    let started = StoredValue::new(false);
    Effect::new(move || {
        let is_open = open.get();
        if is_open {
            present.set(true);
        }
        let Some(element) = panel.get() else {
            started.set_value(false);
            return;
        };
        let set_height = {
            let style = web_sys::HtmlElement::style(&element);
            move |height: &str| {
                let _ = style.set_property("height", height);
            }
        };
        if prefers_reduced_motion() {
            set_height("auto");
            if !is_open {
                present.set(false);
            }
            return;
        }
        // Continue from the visible height so a panel can reverse mid-slide.
        let from = if started.get_value() {
            element.offset_height()
        } else {
            0
        };
        started.set_value(true);
        let to = if is_open { element.scroll_height() } else { 0 };
        set_height(&format!("{from}px"));
        // Reading the layout commits the starting height before it changes.
        let _ = element.offset_height();
        set_height(&format!("{to}px"));
        let end = set_timeout_with_handle(
            move || {
                if is_open {
                    set_height("auto");
                } else {
                    present.try_set(false);
                }
            },
            Duration::from_millis(PANEL_MS),
        );
        on_cleanup(move || {
            if let Ok(end) = end {
                end.clear();
            }
        });
    });
    view! {
        <Show when=move || present.get()>
            <div
                node_ref=panel
                id=id.clone()
                role="region"
                aria-labelledby=labelled_by.clone()
                class="overflow-hidden text-sm transition-[height] duration-200 ease-out motion-reduce:transition-none"
            >
                {children()}
            </div>
        </Show>
    }
}
