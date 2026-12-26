#![recursion_limit = "512"]

#[cfg(feature = "ssr")]
#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    use axum::{Router, routing::get};
    use leptos::prelude::*;
    use leptos_axum::{LeptosRoutes, generate_route_list};
    use portfolio_web::app::{App, shell};
    use portfolio_web::server::{movers_response, performance_response};
    use tower_http::compression::CompressionLayer;
    use tower_http::compression::predicate::{DefaultPredicate, NotForContentType, Predicate};

    // Real environment variables win over both files.
    for file in [".env.local", ".env"] {
        match dotenvy::from_filename(file) {
            Err(error) if !error.not_found() => return Err(error.into()),
            _ => {}
        }
    }

    let options = get_configuration(None)?.leptos_options;
    // Container hosts choose the port and connect from outside the container.
    let addr = match std::env::var("PORT") {
        Ok(port) => std::net::SocketAddr::from(([0, 0, 0, 0], port.parse()?)),
        Err(_) => options.site_addr,
    };
    let routes = generate_route_list(App);
    // HTML is streamed, and compressing it would hold back the first chunk.
    let compression = CompressionLayer::new()
        .compress_when(DefaultPredicate::new().and(NotForContentType::const_new("text/html")));
    let app = Router::new()
        .route("/api/movers", get(movers_response))
        .route("/api/performance", get(performance_response))
        .leptos_routes(&options, routes, {
            let options = options.clone();
            move || shell(options.clone())
        })
        .fallback(leptos_axum::file_and_error_handler(shell))
        .layer(compression)
        .with_state(options);

    let listener = tokio::net::TcpListener::bind(&addr).await?;
    println!("Listening on http://{addr}");
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

/// Resolves when the host or the terminal asks the server to stop, so open
/// requests can finish.
#[cfg(feature = "ssr")]
async fn shutdown_signal() {
    let interrupt = async {
        if tokio::signal::ctrl_c().await.is_err() {
            std::future::pending::<()>().await;
        }
    };
    #[cfg(unix)]
    let terminate = async {
        use tokio::signal::unix::{SignalKind, signal};
        match signal(SignalKind::terminate()) {
            Ok(mut signal) => {
                signal.recv().await;
            }
            Err(_) => std::future::pending().await,
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        () = interrupt => {}
        () = terminate => {}
    }
}

#[cfg(not(feature = "ssr"))]
fn main() {}
