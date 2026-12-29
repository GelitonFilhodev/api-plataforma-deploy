#!/usr/bin/env bash
# Atualiza a stack de produção na VPS (usado pelo GitHub Actions e também manualmente).
# O .env fica apenas na VPS e NUNCA é sobrescrito (não usar `git clean -fd`).
set -euo pipefail

APP_DIR="${VPS_APP_DIR:-$HOME/api-plataforma-deploy}"
BRANCH="${VPS_BRANCH:-main}"
COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile app)

cd "$APP_DIR"

if [[ ! -f .env ]]; then
  echo "ERRO: .env não encontrado em $APP_DIR" >&2
  exit 1
fi

BASE_DOMAIN="$(grep -E '^BASE_DOMAIN=' .env | head -1 | cut -d= -f2- | tr -d '\r')"
: "${BASE_DOMAIN:?BASE_DOMAIN ausente no .env}"

# Quando chamado pelo workflow, o HEAD já foi atualizado e VPS_PREV_SHA guarda o anterior.
PREV_SHA="${VPS_PREV_SHA:-$(git rev-parse HEAD)}"
if [[ -z "${VPS_PREV_SHA:-}" ]]; then
  git fetch origin "$BRANCH"
  git reset --hard "origin/$BRANCH"
fi
NEW_SHA="$(git rev-parse HEAD)"

healthcheck() {
  curl -fsS http://127.0.0.1:3000/docs >/dev/null
  if [[ "$BASE_DOMAIN" != "localhost" && "$BASE_DOMAIN" != "127.0.0.1" ]]; then
    curl -fsS "https://api.${BASE_DOMAIN}/docs" >/dev/null
    curl -fsS "https://painel.${BASE_DOMAIN}/login" >/dev/null
  fi
}

rollback() {
  echo "==> Healthcheck falhou; restaurando $PREV_SHA"
  git reset --hard "$PREV_SHA"
  "${COMPOSE[@]}" up -d --build --remove-orphans
}

echo "==> Atualizando $PREV_SHA -> $NEW_SHA em $APP_DIR"
"${COMPOSE[@]}" up -d --build --remove-orphans

# Seed é idempotente: só cria o admin se ainda não existir.
if ! "${COMPOSE[@]}" exec -T api node dist/users/seed-user.js ADMIN >/tmp/plataforma-seed.log 2>&1; then
  if ! grep -q "já está cadastrado" /tmp/plataforma-seed.log; then
    cat /tmp/plataforma-seed.log >&2
    exit 1
  fi
fi

echo "==> Aguardando API e painel responderem..."
ok=0
for _ in $(seq 1 40); do
  if healthcheck; then
    ok=1
    break
  fi
  sleep 5
done

if (( ok != 1 )); then
  "${COMPOSE[@]}" logs --tail=80 api web || true
  rollback
  echo "ERRO: healthcheck falhou após restaurar $PREV_SHA" >&2
  exit 1
fi

echo "==> Deploy concluído: https://api.${BASE_DOMAIN} e https://painel.${BASE_DOMAIN}"
