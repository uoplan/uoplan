#!/usr/bin/env bash
# Builds engine.wasm, unless it is newer than everything it is made of.
# Installs Rust first where it is missing, as on Cloudflare's build machines.
set -euo pipefail
cd "$(dirname "$0")"

if [[ -f engine.wasm && -z "$(find src Cargo.toml Cargo.lock -newer engine.wasm)" ]]; then
  exit 0
fi

# Cloudflare keeps only the pnpm store between builds, so the toolchain goes there.
if [[ -n "${WORKERS_CI:-}" ]]; then
  cache="$(cd ../.. && pwd)/.pnpm-store/rust"
  export RUSTUP_HOME="$cache/rustup" CARGO_HOME="$cache/cargo" CARGO_TARGET_DIR="$cache/target"
fi
export PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"

if ! command -v cargo > /dev/null; then
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal
fi

# rust-toolchain.toml names the target, which rustup then installs.
cargo build --release --target wasm32-unknown-unknown
cp "${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/release/uoplan_engine.wasm" engine.wasm
