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

## Deploy

The `Dockerfile` builds the server and browser bundle into a small image. The
server listens on `PORT`, which defaults to 80 in the image:

```bash
docker build -t portfolio-web .
docker run --rm -p 8080:80 --env-file .env.local portfolio-web
```

Leave out `--env-file` if you have no `.env.local`. Then open
<http://localhost:8080>.

To deploy to Vercel as its own project, next to the Next.js one:

1. Import this repository again as a new Vercel project.
2. Set the root directory to `apps/web-rs`. Vercel should detect the
   `Dockerfile` and select the Container preset.
3. Add `APCA_API_KEY_ID` and `APCA_API_SECRET_KEY` as environment variables,
   and `SEC_USER_AGENT` if you use it.
4. Deploy.

Filings and prices are cached in memory, so the first visit after the
container has been idle loads them again.

To run without Docker, ship `target/release/portfolio-web` with `target/site`,
and set `LEPTOS_SITE_ROOT` to the location of `site`.

## Layout

- `src/server/`: filings, market data and the simulation; server only
- `src/api.rs`: server functions the page loads its data with
- `src/components/`: the interface
- `src/d3.rs`, `src/format.rs`: the parts of D3 and `Intl` the app needs.
  `tests/parity.rs` checks them against values recorded from the original app.
