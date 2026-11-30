#!/usr/bin/env bash
# Deploy on the server: build, migrate, restart app.
# Запуск: cd /path/to/Smena_slots_manage && bash deploy/deploy.sh  (не source!)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)

if [[ -f .env ]]; then
  set -a
  # shellcheck source=/dev/null
  source .env
  set +a
fi

echo "==> Building images (sequential, lower peak RAM)..."
COMPOSE_PARALLEL_LIMIT=1 "${COMPOSE[@]}" build migrate app

bash "$SCRIPT_DIR/migrate.sh"

echo "==> Starting services..."
"${COMPOSE[@]}" up -d postgres app

echo "==> Done."
"${COMPOSE[@]}" ps