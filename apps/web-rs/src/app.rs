use leptos::prelude::*;
use leptos_meta::{HashedStylesheet, MetaTags, Title, provide_meta_context};
use leptos_router::components::{Route, Router, Routes};
use leptos_router::hooks::use_query_map;
use leptos_router::path;

use crate::api::{get_dashboard, get_history};
use crate::components::dashboard::DashboardView;
use crate::components::skeletons::DashboardSkeleton;

pub fn shell(options: LeptosOptions) -> impl IntoView {
    view! {
        <!DOCTYPE html>
        <html lang="en">
            <head>
                <meta charset="utf-8"/>
                <meta name="viewport" content="width=device-width, initial-scale=1"/>
                {["poppins-400", "poppins-700", "roboto-mono"]
                    .map(|font| {
                        view! {
                            <link
                                rel="preload"
                                href=format!("/fonts/{font}.woff2")
                                r#as="font"
                                r#type="font/woff2"
                                crossorigin="anonymous"
                            />
                        }
                    })}
                <AutoReload options=options.clone()/>
                <HydrationScripts options=options.clone()/>
                <HashedStylesheet options id="leptos"/>
                <MetaTags/>
            </head>
            <body class="bg-background text-foreground min-h-dvh font-sans antialiased">
                <App/>
            </body>
        </html>
    }
}

#[component]
pub fn App() -> impl IntoView {
    provide_meta_context();
    view! {
        <Title text="Buffett Portfolio Dashboard"/>
        <Router>
            <Routes fallback=NotFound>
                <Route path=path!("") view=HomePage/>
            </Routes>
        </Router>
    }
}

#[component]
fn HomePage() -> impl IntoView {
    let query = use_query_map();
    // The first report and the history stream in with the page. After that,
    // `DashboardView` loads the quarters a visitor selects.
    let initial = OnceResource::new(get_dashboard(query.with_untracked(|q| q.get("quarter"))));
    let history = OnceResource::new(get_history());
    view! {
        <main class="portfolio">
            <header>
                <div class="cap">"BERKSHIRE HATHAWAY"</div>
                <h1>"The reported portfolio"</h1>
            </header>
            <Suspense fallback=DashboardSkeleton>
                {move || Suspend::new(async move {
                    match initial.await {
                        Ok(Some(dashboard)) => {
                            view! { <DashboardView initial=dashboard history/> }.into_any()
                        }
                        Ok(None) => {
                            view! {
                                <p>
                                    "No report is available for that quarter. "
                                    <a href="/" rel="external">"View latest quarter"</a>
                                </p>
                            }
                                .into_any()
                        }
                        Err(_) => view! { <LoadError/> }.into_any(),
                    }
                })}
            </Suspense>
        </main>
    }
}

#[component]
fn LoadError() -> impl IntoView {
    view! {
        <div role="alert" class="col-span-full mx-auto max-w-2xl p-6">
            <h2>"Something went wrong"</h2>
            <button
                type="button"
                class="mt-4 rounded-md border px-3 py-1.5 text-sm"
                on:click=|_| {
                    let _ = window().location().reload();
                }
            >
                "Try again"
            </button>
        </div>
    }
}

#[component]
fn NotFound() -> impl IntoView {
    view! {
        <main class="mx-auto max-w-2xl p-6">
            <h1 class="text-2xl font-semibold">"Page not found"</h1>
            <a href="/" class="mt-4 inline-block underline">
                "Back home"
            </a>
        </main>
    }
}
