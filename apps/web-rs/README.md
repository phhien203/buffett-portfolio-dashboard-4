# Berkshire Hathaway portfolio explorer, in Rust

The dashboard rewritten with [Leptos](https://leptos.dev) and Axum. One Rust
codebase renders the page on the server and runs in the browser as
WebAssembly. It has the same features, data sources and look as `apps/web`.

## Setup

Install [rustup](https://rustup.rs) and
[cargo-leptos](https://github.com/leptos-rs/cargo-leptos)
(`cargo install --locked cargo-leptos`). `rust-toolchain.toml` adds the
WebAssembly target.

To show live market data, copy `.env.example` to `.env.local` and add Alpaca
keys. Without them the dashboard shows sample movers.

## Commands

- `pnpm dev`: start the app on port 3000 and rebuild on changes
- `pnpm run build`: build the release server and browser bundle
- `pnpm start`: run the release build; set `LEPTOS_SITE_ADDR` to change the
  address
- `pnpm test`: unit tests
- `pnpm e2e`: Playwright tests against a release build; run
  `pnpm exec playwright install chromium` once first

To deploy, ship `target/release/portfolio-web` with `target/site`, and set
`LEPTOS_SITE_ROOT` to the location of `site`.

## Layout

- `src/server/`: filings, market data and the simulation; server only
- `src/api.rs`: server functions the page loads its data with
- `src/components/`: the interface
- `src/d3.rs`, `src/format.rs`: the parts of D3 and `Intl` the app needs.
  `tests/parity.rs` checks them against values recorded from the original app.
