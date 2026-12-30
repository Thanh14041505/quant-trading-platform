#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -s dist/index.html
mkdir -p release
archive="quantlens-$(node -p "require('./package.json').version").tar.gz"
# Only include runtime files. In particular, never include local quotes, keys or test reports.
tar -czf "release/$archive" dist/index.html dist/assets server/*.mjs api/*.mjs \
  src/hold/catalog.mjs src/provider-prices.mjs src/session-clock.mjs src/routine/schedule.mjs scripts/chot-desktop.mjs package.json package-lock.json
(
  cd release
  sha256sum "$archive" > "$archive.sha256"
  sha256sum -c "$archive.sha256"
)
