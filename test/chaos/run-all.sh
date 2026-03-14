#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="$SCRIPT_DIR/docker-compose.chaos.yml"
API_DIR="$(cd "$SCRIPT_DIR/../../apps/api" && pwd)"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

passed=0
failed=0
skipped=0
results=()

cleanup() {
  echo ""
  echo "Tearing down chaos infrastructure..."
  docker compose -f "$COMPOSE_FILE" down -v --remove-orphans 2>/dev/null || true
}

trap cleanup EXIT

echo "=============================================="
echo "  DonorLens v2 — Chaos Engineering Suite"
echo "=============================================="
echo ""

# Parse arguments
SCENARIOS=()
SKIP_INFRA=false
for arg in "$@"; do
  case "$arg" in
    --skip-infra) SKIP_INFRA=true ;;
    --only=*) SCENARIOS+=("${arg#--only=}") ;;
    *) SCENARIOS+=("$arg") ;;
  esac
done

# Start infrastructure
if [ "$SKIP_INFRA" = false ]; then
  echo "Starting chaos test infrastructure..."
  docker compose -f "$COMPOSE_FILE" up -d --wait
  echo "Infrastructure ready."
  echo ""
fi

# Default: run all scenarios
if [ ${#SCENARIOS[@]} -eq 0 ]; then
  SCENARIOS=(
    "db-pool-exhaustion"
    "redis-failure"
    "graceful-shutdown"
    "slow-dependency"
    "memory-leak-detection"
  )
fi

for scenario in "${SCENARIOS[@]}"; do
  SCRIPT="$SCRIPT_DIR/scenarios/${scenario}.ts"

  if [ ! -f "$SCRIPT" ]; then
    echo -e "${YELLOW}[SKIP]${NC} ${scenario} — file not found"
    skipped=$((skipped + 1))
    results+=("SKIP: $scenario")
    continue
  fi

  echo ""
  echo "----------------------------------------------"
  echo "  Running: $scenario"
  echo "----------------------------------------------"

  if npx tsx "$SCRIPT"; then
    echo -e "${GREEN}[PASS]${NC} $scenario"
    passed=$((passed + 1))
    results+=("PASS: $scenario")
  else
    echo -e "${RED}[FAIL]${NC} $scenario"
    failed=$((failed + 1))
    results+=("FAIL: $scenario")
  fi
done

# Summary
echo ""
echo "=============================================="
echo "  Chaos Test Results"
echo "=============================================="
for r in "${results[@]}"; do
  case "$r" in
    PASS*) echo -e "  ${GREEN}${r}${NC}" ;;
    FAIL*) echo -e "  ${RED}${r}${NC}" ;;
    SKIP*) echo -e "  ${YELLOW}${r}${NC}" ;;
  esac
done
echo ""
echo "  Total: $((passed + failed + skipped)) | Passed: $passed | Failed: $failed | Skipped: $skipped"
echo "=============================================="

if [ "$failed" -gt 0 ]; then
  exit 1
fi
