#!/usr/bin/env bash
# Deploy-Skript für „Moorland Mayhem – Featherstorm“.
#
# 1) Produktionbuild (dist/) erstellen
# 2) User-Systemd-Service neu starten (liefert dist/ auf 127.0.0.1:5280 aus)
#
# Tailscale publiert den Service im Tailnet:
#   https://silenttz-server.tail6d2826.ts.net:5280/
# (einmalig eingerichtet via: tailscale serve --bg --https=5280 http://127.0.0.1:5280)
#
# Nutzung: npm run deploy   bzw.   ./scripts/deploy.sh
set -euo pipefail

PORT="${PORT:-5280}"
SERVICE="moorland-mayhem.service"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$REPO_DIR"

echo ">>> Produktionbuild (vite build) …"
npm run build

echo ">>> Service ${SERVICE} neu starten …"
systemctl --user restart "${SERVICE}"

echo ">>> Warte auf HTTP 200 auf 127.0.0.1:${PORT} …"
for _ in $(seq 1 20); do
  code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/" || true)"
  if [ "${code}" = "200" ]; then
    echo ">>> OK – lokal 200. Im Tailnet erreichbar unter:"
    echo ">>> https://silenttz-server.tail6d2826.ts.net:${PORT}/"
    exit 0
  fi
  sleep 0.5
done

echo ">>> FEHLER: Service antwortet nicht mit 200 (zuletzt: ${code:-none})." >&2
systemctl --user status "${SERVICE}" --no-pager >&2 || true
exit 1
