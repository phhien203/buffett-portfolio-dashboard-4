FROM rust:1.97.1-bookworm AS build

# Use the image's own toolchain instead of downloading the one that
# rust-toolchain.toml names.
ENV RUSTUP_TOOLCHAIN=1.97.1
ARG CARGO_LEPTOS_VERSION=0.3.14
ARG CARGO_LEPTOS_SHA256=6e8491db0b740068368cffe06c7e0eac58aa2c7fafff28f2736087b60336affa
RUN rustup target add wasm32-unknown-unknown \
  && curl -fsSLo /tmp/cargo-leptos.tar.gz "https://github.com/leptos-rs/cargo-leptos/releases/download/v${CARGO_LEPTOS_VERSION}/cargo-leptos-x86_64-unknown-linux-musl.tar.gz" \
  && echo "${CARGO_LEPTOS_SHA256}  /tmp/cargo-leptos.tar.gz" | sha256sum -c - \
  && tar -xzf /tmp/cargo-leptos.tar.gz -C /usr/local/bin --strip-components=1 --wildcards '*/cargo-leptos'

WORKDIR /app
COPY . .
RUN cargo leptos build --release

FROM gcr.io/distroless/cc-debian12:nonroot
WORKDIR /app
COPY --from=build /app/target/release/portfolio-web ./
COPY --from=build /app/target/site ./site
ENV LEPTOS_SITE_ROOT=site LEPTOS_ENV=PROD PORT=80
EXPOSE 80
ENTRYPOINT ["./portfolio-web"]
