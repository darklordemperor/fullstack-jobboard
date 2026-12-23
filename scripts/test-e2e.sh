#!/usr/bin/env bash
set -euo pipefail

repo_root="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$repo_root"
# Linux keeps real file ownership on mounted folders.
if [[ "$(uname -s)" == Linux ]]; then
  export APP_UID="${APP_UID:-$(id -u)}"
fi

cleanup() {
  docker compose rm -sf frontend-e2e backend-e2e mailpit-e2e >/dev/null 2>&1 || true
}

trap cleanup EXIT
cleanup
if [[ "${FULL_BROWSER_SUITE:-0}" == "1" ]]; then
  # Browser tests mutate fixtures. Give each engine a freshly seeded database.
  failed=0
  for engine in chromium firefox webkit; do
    cleanup
    docker compose --profile e2e run --rm --build -e FULL_BROWSER_SUITE=1 \
      -e PLAYWRIGHT_HTML_OUTPUT_DIR="/app/playwright-report/$engine" \
      playwright-e2e npx playwright test --project="$engine" --output="/app/test-results/$engine" || failed=1
  done
  exit "$failed"
fi
docker compose --profile e2e run --rm --build playwright-e2e
