# Berkshire Hathaway portfolio explorer

Select a quarter to explore the original public Form 13F report. Values are in
U.S. dollars at quarter end. Click an industry on the D3 chart to see its
companies; click again to return.

The server reads the public Berkshire filing index and holdings from 13f.info.
To prefer EDGAR directly, set `SEC_USER_AGENT` in the app's `.env.local` to a
descriptive application name and your contact email. If EDGAR is unavailable,
the server tries 13f.info; its available history may be shorter. The source link
under the chart identifies the report used. No market-data API key is needed.

## Start the app

The dashboard has two versions with the same features: the Next.js app in
`apps/web` and a Rust rewrite in `apps/web-rs`. Both run at
<http://localhost:3000>, so start one at a time.

You need [Node.js](https://nodejs.org) 24.11 or later and
[pnpm](https://pnpm.io/installation). Install the dependencies from the
repository root:

```bash
pnpm install
```

### Rust app

1. Install [rustup](https://rustup.rs), then the Leptos build tool:

   ```bash
   cargo install --locked cargo-leptos
   ```

   If `cargo leptos` is not found afterwards, add `~/.cargo/bin` to your
   `PATH`.

2. Start the development server, which rebuilds when you change a file:

   ```bash
   cd apps/web-rs
   pnpm dev
   ```

   The first build compiles every dependency and takes a few minutes.

To run the optimized version instead, use `pnpm run build` and then
`pnpm start`. See the [Rust app's README](apps/web-rs/README.md) for tests,
deployment and code layout.

### Next.js app

```bash
pnpm dev
```

### Live market data (optional)

Without Alpaca keys, the dashboard shows sample movers and no performance
chart. To connect a free Alpaca Paper account, copy `.env.example` to
`.env.local` in the app's folder, fill in `APCA_API_KEY_ID` and
`APCA_API_SECRET_KEY`, and restart the app.

## Development

- Check everything is ready:

```bash
vp run ready
```

- Run the tests:

```bash
vp run -r test
```

- Build the monorepo:

```bash
vp run -r build
```

- Run the development server:

```bash
vp run dev
```
