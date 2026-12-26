//! Shared building blocks: cards, icons and placeholders.

use leptos::prelude::*;

#[component]
pub fn Card(#[prop(optional)] class: &'static str, children: Children) -> impl IntoView {
    view! {
        <div
            data-slot="card"
            class=format!(
                "bg-card text-card-foreground ring-foreground/10 flex flex-col gap-(--card-spacing) overflow-hidden rounded-xl py-(--card-spacing) text-sm ring-1 [--card-spacing:--spacing(4)] has-data-[slot=card-footer]:pb-0 {class}",
            )
        >
            {children()}
        </div>
    }
}

#[component]
pub fn CardHeader(children: Children) -> impl IntoView {
    view! {
        <div
            data-slot="card-header"
            class="grid auto-rows-min items-start gap-1 rounded-t-xl px-(--card-spacing) has-data-[slot=card-description]:grid-rows-[auto_auto]"
        >
            {children()}
        </div>
    }
}

#[component]
pub fn CardDescription(children: Children) -> impl IntoView {
    view! {
        <div data-slot="card-description" class="text-muted-foreground text-sm">
            {children()}
        </div>
    }
}

#[component]
pub fn CardContent(class: &'static str, children: Children) -> impl IntoView {
    view! {
        <div data-slot="card-content" class=format!("px-(--card-spacing) {class}")>
            {children()}
        </div>
    }
}

#[component]
pub fn CardFooter(children: Children) -> impl IntoView {
    view! {
        <div
            data-slot="card-footer"
            class="bg-muted/50 flex items-center rounded-b-xl border-t p-(--card-spacing)"
        >
            {children()}
        </div>
    }
}

/// Placeholder shape for content that is still loading. It is hidden from
/// assistive technology; pair it with a status message such as an `<output>`.
#[component]
pub fn Skeleton(
    class: &'static str,
    #[prop(optional, into)] style: Option<String>,
) -> impl IntoView {
    view! {
        <div
            data-slot="skeleton"
            aria-hidden="true"
            class=format!("bg-muted-foreground/12 animate-pulse rounded-md motion-reduce:animate-none {class}")
            style=style
        ></div>
    }
}

// Icons from Lucide (ISC license).
#[derive(Clone, Copy)]
pub enum Icon {
    ChevronDown,
    ChevronUp,
    Close,
    Info,
}

#[component]
pub fn IconView(
    icon: Icon,
    #[prop(default = 24)] size: u32,
    #[prop(optional)] class: &'static str,
) -> impl IntoView {
    let path = match icon {
        Icon::ChevronDown => "m6 9 6 6 6-6",
        Icon::ChevronUp => "m18 15-6-6-6 6",
        Icon::Close => "M18 6 6 18M6 6l12 12",
        Icon::Info => "M12 16v-4M12 8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
    };
    view! {
        <svg
            width=size
            height=size
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class=class
            aria-hidden="true"
        >
            <path d=path></path>
        </svg>
    }
}
