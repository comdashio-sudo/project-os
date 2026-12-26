#!/usr/bin/env bash
# NEVER RUN IN CI: no workflow calls this script, and it must stay that way. It opens closed tools in a throw-away local copy only.
# The full Zero Data Entry and Collections journeys, walked while both tools are still closed to buyers' own files in the store (owner, 2026-12-23), so the
# full journeys don't rot while CI walks the closed ones. The tools are opened ONLY in a throw-away copy of this commit: a temporary git worktree whose
# shared/storeCatalog.ts drops them from OWN_FILE_CLOSED (and lists Collections); this tree, the branch and production are untouched. Local use only.
#
#   env as scripts/e2e-zde-journey.mjs (DATABASE_URL, SERVER_DATABASE_URL on project_os_integration_test, JWT_SECRET; PLAYWRIGHT_* where needed)
#   bash scripts/e2e-open-journeys-local.sh            OUT_DIR=./open-journeys-out for screenshots
set -euo pipefail
repo="$(git rev-parse --show-toplevel)"
copy="$(mktemp -d /tmp/open-journeys.XXXXXX)"
out="${OUT_DIR:-$repo/open-journeys-out}"
git -C "$repo" worktree add --detach --quiet "$copy" HEAD
trap 'git -C "$repo" worktree remove --force "$copy"' EXIT
ln -s "$repo/node_modules" "$copy/node_modules"
cd "$copy"
node - <<'JS'
const fs = require("node:fs");
const file = "shared/storeCatalog.ts";
let source = fs.readFileSync(file, "utf8");
const closed = source.match(/export const OWN_FILE_CLOSED: readonly string\[\] = \[[^\]]*\]/);
const listed = source.match(/export const STORE_LISTED: readonly string\[\] = \[[^\]]*\]/);
if (!closed || !listed) { console.error("shared/storeCatalog.ts changed shape: OWN_FILE_CLOSED or STORE_LISTED not found"); process.exit(2); }
source = source.replace(closed[0], closed[0].replace(/"ZERO_DATA_ENTRY",?\s*/, "").replace(/"COLLECTIONS",?\s*/, ""));
source = source.replace(listed[0], listed[0].replace(/\]$/, ', "COLLECTIONS"]'));
fs.writeFileSync(file, source);
console.log("opened in the copy only: Zero Data Entry and Collections");
JS
pnpm build > "$copy/build.log" 2>&1 || { tail -40 "$copy/build.log"; exit 1; }
status=0
OUT_DIR="$out/zde" node --import tsx scripts/e2e-zde-journey.mjs || status=1
OUT_DIR="$out/collections" node --import tsx scripts/e2e-collections-journey.mjs || status=1
exit $status
