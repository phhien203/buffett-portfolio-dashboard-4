//! Small helpers around browser APIs. Only called from effects and events.

use leptos::prelude::*;
use leptos::wasm_bindgen::{JsCast, prelude::Closure};
use send_wrapper::SendWrapper;

pub fn is_hidden() -> bool {
    document().hidden()
}

pub fn prefers_reduced_motion() -> bool {
    window()
        .match_media("(prefers-reduced-motion: reduce)")
        .ok()
        .flatten()
        .is_some_and(|query| query.matches())
}

/// The pointer's exact position in the viewport. `client_x` and `client_y`
/// drop the fraction, which can select the wrong session in a dense chart.
pub fn pointer_position(event: &web_sys::PointerEvent) -> (f64, f64) {
    let read = |name: &str| {
        js_sys::Reflect::get(event, &name.into())
            .ok()
            .and_then(|value| value.as_f64())
            .unwrap_or_default()
    };
    (read("clientX"), read("clientY"))
}

/// Calls `callback` with the element's content size now and on every change,
/// until the current owner is cleaned up.
pub fn observe_size(element: &web_sys::Element, callback: impl Fn(f64, f64) + 'static) {
    let closure = Closure::<dyn FnMut(js_sys::Array)>::new(move |entries: js_sys::Array| {
        if let Ok(entry) = entries.get(0).dyn_into::<web_sys::ResizeObserverEntry>() {
            let rect = entry.content_rect();
            callback(rect.width(), rect.height());
        }
    });
    let Ok(observer) = web_sys::ResizeObserver::new(closure.as_ref().unchecked_ref()) else {
        return;
    };
    observer.observe(element);
    let observer = SendWrapper::new((observer, closure));
    on_cleanup(move || observer.0.disconnect());
}

/// Calls `callback` when the tab is hidden or shown, until cleanup.
pub fn on_visibility_change(callback: impl Fn() + 'static) {
    let closure = Closure::<dyn FnMut()>::new(callback);
    let _ = document()
        .add_event_listener_with_callback("visibilitychange", closure.as_ref().unchecked_ref());
    let closure = SendWrapper::new(closure);
    on_cleanup(move || {
        let _ = document().remove_event_listener_with_callback(
            "visibilitychange",
            closure.as_ref().unchecked_ref(),
        );
    });
}
