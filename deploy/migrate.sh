#!/usr/bin/env bash
# Apply pending SQL migrations (docker/postgres/migrations) via the migrate service.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)

if [[ -f .env ]]; then
  set -a
  # shellcheck source=/dev/null
  source .env
  set +a
fi

echo "==> Ensuring Postgres is up..."
"${COMPOSE[@]}" up -d postgres

echo "==> Waiting for Postgres..."
for _ in $(seq 1 60); do
  if "${COMPOSE[@]}" exec -T postgres pg_isready -U "${POSTGRES_USER:-volunty}" -d "${POSTGRES_DB:-volunty}" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
if ! "${COMPOSE[@]}" exec -T postgres pg_isready -U "${POSTGRES_USER:-volunty}" -d "${POSTGRES_DB:-volunty}" >/dev/null 2>&1; then
  echo "Postgres did not become ready in time."
  exit 1
fi

echo "==> Running database migrations..."
"${COMPOSE[@]}" run --rm migrate