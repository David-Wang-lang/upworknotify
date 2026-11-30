#!/usr/bin/env bash
# Runs on the VPS as deploy after CI uploads a release to
# /home/deploy/upworknotify/releases/<sha>. Installs, builds, switches the
# stable app link, and reloads both PM2 processes. A release that does not
# answer as itself is rolled back.
set -euo pipefail

SHA="${1:?usage: deploy.sh <release sha>}"
ROOT=/home/deploy/upworknotify
REL="$ROOT/releases/$SHA"
KEEP=5
PUBLIC_URL="${UPWORK_PUBLIC_URL:-https://upwork.jobapplicationtracking.tech}"

cd "$REL"
mkdir -p "$ROOT/data"
if [ ! -f "$ROOT/.env" ]; then
  umask 077
  cat > "$ROOT/.env" <<EOF
NODE_ENV=production
APP_URL=$PUBLIC_URL
APP_PORT=3010
DATABASE_PATH=$ROOT/data/app.db
WEBHOOK_PUBLIC_URL=$PUBLIC_URL
ENCRYPTION_KEY=$(openssl rand -hex 32)
SESSION_SECRET=$(openssl rand -hex 32)
WORKER_HEARTBEAT_INTERVAL_MS=10000
OUTBOX_POLL_INTERVAL_MS=500
MAX_DELIVERY_ATTEMPTS=5
LOG_LEVEL=info
LOG_RETENTION_DAYS=30
NOTIFICATION_RETENTION_DAYS=90
PREVIEW_RETENTION_DAYS=30
HEARTBEAT_DELAYED_AFTER_MS=180000
HEARTBEAT_OFFLINE_AFTER_MS=600000
EOF
  chmod 600 "$ROOT/.env"
fi
ln -sfn "$ROOT/.env" .env
echo "$SHA" > REVISION

echo "==> Installing dependencies"
npm ci --no-audit --no-fund

echo "==> Building web and worker"
npm run build

if [ ! -s "$ROOT/.admin-password" ]; then
  password="$(openssl rand -base64 18 | tr -d '\n')"
  printf '%s\n' "$password" > "$ROOT/.admin-password"
  chmod 600 "$ROOT/.admin-password"
  ADMIN_USERNAME=admin ADMIN_PASSWORD="$password" npx tsx scripts/create-admin.ts
  echo "Administrator created: admin / $password"
fi

PREV="$(readlink -f "$ROOT/app" 2>/dev/null || true)"
export UPWORK_APP_DIR="$ROOT/app"

switch_to() {
  ln -sfn "$1" "$ROOT/app.next"
  mv -T "$ROOT/app.next" "$ROOT/app"
  if pm2 describe upwork-notify-web >/dev/null 2>&1; then
    pm2 startOrReload "$ROOT/app/deployment/ecosystem.config.cjs" --update-env
  else
    pm2 start "$ROOT/app/deployment/ecosystem.config.cjs"
  fi
}

healthy() {
  local want="$1"
  local i
  for i in $(seq 1 30); do
    if curl -fsS http://127.0.0.1:3010/api/health 2>/dev/null | grep -q "\"revision\":\"$want\""; then
      return 0
    fi
    sleep 2
  done
  return 1
}

echo "==> Switching to $SHA"
switch_to "$REL"
if ! healthy "$SHA"; then
  echo "!! $SHA is not healthy" >&2
  pm2 logs upwork-notify-web --nostream --lines 40 >&2 || true
  pm2 logs upwork-notify-worker --nostream --lines 40 >&2 || true
  if [ -n "$PREV" ] && [ "$PREV" != "$REL" ]; then
    echo "!! Rolling back to $(basename "$PREV")" >&2
    switch_to "$PREV"
  else
    pm2 delete upwork-notify-web upwork-notify-worker >/dev/null 2>&1 || true
  fi
  exit 1
fi

node "$ROOT/app/scripts/point-caddy.mjs"
cron_line="* * * * * /usr/bin/node $ROOT/app/scripts/point-caddy.mjs >/dev/null 2>&1"
(crontab -l 2>/dev/null | grep -v 'scripts/point-caddy.mjs' || true; echo "$cron_line") | crontab -
pm2 save

echo "==> Removing old releases"
ls -1dt "$ROOT"/releases/*/ 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
  [ "$(readlink -f "$old")" = "$(readlink -f "$ROOT/app")" ] || rm -rf "$old"
done
echo "==> Deployed $SHA"
