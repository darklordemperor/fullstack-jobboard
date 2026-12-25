#!/usr/bin/env bash
# Times the busiest API requests with 10,000 synthetic jobs in a throwaway project.
# Needs Docker and installed backend Composer packages.
#
#   bash scripts/measure-latency.sh
#
# COMPOSE_EXTRA can name one more Compose file, for example to use a named volume.
set -euo pipefail
cd "$(dirname "$0")/.."
export MSYS_NO_PATHCONV=1

project="site$(date +%s)"
compose=(docker compose -p "$project" -f compose.benchmark.yml)
[ -n "${COMPOSE_EXTRA:-}" ] && compose+=(-f "$COMPOSE_EXTRA")
runner="$project-php"
cleanup() {
  docker rm -f "$runner" >/dev/null 2>&1 || true
  "${compose[@]}" down --volumes --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT

"${compose[@]}" up -d --wait bench-mysql bench-redis >/dev/null 2>&1
# The same servers as the real API: nginx in front of PHP-FPM.
"${compose[@]}" run -d --rm --no-deps --use-aliases --name "$runner" benchmark \
  sh -c 'php-fpm -D && exec nginx -g "daemon off;"' >/dev/null
for _ in $(seq 1 60); do
  [ "$(docker exec "$runner" cat /proc/1/comm 2>/dev/null)" = nginx ] && break
  sleep 1
done

SITE="$(docker exec "$runner" php tests/Benchmarks/Site.php seed)"
export SITE
docker exec "$runner" php tests/Benchmarks/Site.php weigh
echo
k6=(docker run --rm -i --network "${project}_default" -e SITE --entrypoint sh
  grafana/k6@sha256:3d8e5c7f1d53ec59408c2ffbd9943602a0985ffcbd4a2430ec00f3ffca89796e -c)
# The files are sent as an archive, because some hosts cannot share this folder with Docker.
tar -C backend/tests/Benchmarks -cf - site.js site.json | "${k6[@]}" \
  'mkdir /tmp/bench && tar -C /tmp/bench -xf - && k6 run --quiet /tmp/bench/site.js'
