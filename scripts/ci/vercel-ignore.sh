#!/usr/bin/env bash
# Vercel "Ignored Build Step" (vercel.json "ignoreCommand"). Exit 0 = SKIP this deployment, exit 1 = build it (Vercel's documented meaning).
#
# A push that changes only documentation or workflow files cannot change what runs in production, so it does not need a deployment (every deployment counts against
# the plan's daily limit). Skipped only when EVERY file changed since the last successful deployment is under docs/, qa/ or .github/, or is a Markdown file.
# At any doubt it builds: no previous deployment, a commit this clone does not have, a diff that cannot be computed, an empty diff. Nothing here can hide a code change.
set -u

# Production is built from the `production` branch ONLY, and that branch is moved by .github/workflows/migrate-production.yml after the database migrations and the release check
# passed. A production build of `main` (Vercel's Production Branch still set to main) would ship code before its migrations: refused here, whatever the dashboard says.
if [ "${VERCEL_ENV:-}" = "production" ] && [ "${VERCEL_GIT_COMMIT_REF:-}" = "main" ]; then
  echo "vercel-ignore: skip (production is deployed from the production branch, after the migrations; main is a Preview only)"; exit 0
fi

# Q-52 (adviser, 2026-11-19): a Preview is built for main only. A pull-request branch is checked by CI, not by a deployment, and every Preview counts against the
# plan's rolling daily limit (100), which open pull requests used up and so blocked main's own builds. Skipped only when Vercel says it is a Preview of a named branch other
# than main; a production build, a Preview of main and a run without those variables go on to the checks below.
# The one exception: `staging`, the Moyasar test environment (scripts/lib/stagingMigrate.mjs), which has its own test database and test key.
if [ "${VERCEL_ENV:-}" = "preview" ] && [ -n "${VERCEL_GIT_COMMIT_REF:-}" ] && [ "${VERCEL_GIT_COMMIT_REF}" != "main" ] && [ "${VERCEL_GIT_COMMIT_REF}" != "staging" ]; then
  echo "vercel-ignore: skip (a Preview of ${VERCEL_GIT_COMMIT_REF}: only main gets a Preview; pull requests are checked by CI)"; exit 0
fi

previous="${VERCEL_GIT_PREVIOUS_SHA:-}"
current="${VERCEL_GIT_COMMIT_SHA:-HEAD}"

build() { echo "vercel-ignore: build ($1)"; exit 1; }
skip()  { echo "vercel-ignore: skip ($1)"; exit 0; }

[ -n "$previous" ] || build "no previous successful deployment"
git cat-file -e "${previous}^{commit}" 2>/dev/null || build "the previous deployment's commit is not in this clone"
git cat-file -e "${current}^{commit}" 2>/dev/null || build "the current commit cannot be read"

changed="$(git diff --name-only "$previous" "$current" 2>/dev/null)" || build "the diff cannot be computed"
[ -n "$changed" ] || build "no file differs from the last deployment"

while IFS= read -r file; do
  case "$file" in
    docs/*|qa/*|.github/*|*.md) ;;
    *) build "a deployable file changed: $file" ;;
  esac
done <<< "$changed"

skip "only documentation or workflow files changed ($(printf '%s\n' "$changed" | wc -l | tr -d ' ') file(s))"
