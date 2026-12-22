#!/usr/bin/env bash
# Builds the static store preview into dist/store-preview (see scripts/store-preview/main.tsx). Only the store's own public files are copied.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; repo="$(cd "$here/../.." && pwd)"
public="$(mktemp -d)"
cp -r "$repo/client/public/fonts" "$repo/client/public/brand" "$repo/client/public/store" "$public/"
PREVIEW_PUBLIC="$public" pnpm exec vite build --config "$here/vite.config.ts" --logLevel warn
node "$here/finish.mjs" "$repo/dist/store-preview"
