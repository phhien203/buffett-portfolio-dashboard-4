#![recursion_limit = "512"]

pub mod api;
pub mod app;
mod browser;
mod components;
pub mod d3;
pub mod format;
pub mod history;
pub mod model;
pub mod performance;
#[cfg(feature = "ssr")]
pub mod server;

#[cfg(feature = "hydrate")]
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn hydrate() {
    console_error_panic_hook::set_once();
    leptos::mount::hydrate_body(app::App);
}
