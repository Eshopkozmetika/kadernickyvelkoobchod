#!/usr/bin/env bash
# Kadernícky veľkoobchod — jednorazové vytvorenie testovacieho náhľadu (spúšťa root na serveri).
#   DOMAIN=test.kadernickyvelkoobchod.sk bash deploy/setup-preview.sh
# Predpoklad: DNS záznam A pre $DOMAIN smeruje na server (185.111.88.177).
set -Eeuo pipefail
DOMAIN="${DOMAIN:-test.kadernickyvelkoobchod.sk}"
WEB_CONTAINER='kvo-preview'
PROXY_CONTAINER='backend-proxy-1'
NETWORK='backend_default'
WEB_ROOT='/opt/kvo/preview'
CADDYFILE='/opt/rebos/backend/deploy/Caddyfile'
if [[ ${EUID} -ne 0 ]]; then echo 'Spusti ako root.' >&2; exit 1; fi
[[ -f "$CADDYFILE" ]] || { echo "Nenašiel som $CADDYFILE." >&2; exit 1; }
docker inspect "$PROXY_CONTAINER" >/dev/null 2>&1 || { echo "Caddy kontajner $PROXY_CONTAINER nebeží." >&2; exit 1; }
docker network inspect "$NETWORK" >/dev/null 2>&1 || { echo "Docker sieť $NETWORK neexistuje." >&2; exit 1; }
if grep -Fq "$DOMAIN {" "$CADDYFILE"; then echo "$DOMAIN už má Caddy konfiguráciu; nič nemením." >&2; exit 1; fi
if docker inspect "$WEB_CONTAINER" >/dev/null 2>&1; then echo "Kontajner $WEB_CONTAINER už existuje; nič nemením." >&2; exit 1; fi
mkdir -p "$WEB_ROOT"
SRC="$(cd "$(dirname "$0")/.." && pwd)/site/index.html"
if [[ -s "$SRC" ]]; then install -o root -g root -m 0644 "$SRC" "$WEB_ROOT/index.html"; else echo '<!doctype html><title>test</title>Čaká na nasadenie.' > "$WEB_ROOT/index.html"; fi
docker run -d --name "$WEB_CONTAINER" --restart unless-stopped --network "$NETWORK" \
  --mount "type=bind,src=$WEB_ROOT,dst=/usr/share/nginx/html,readonly" nginx:1.27-alpine >/dev/null
BACKUP="${CADDYFILE}.bak.kvo.$(date +%Y%m%d%H%M%S)"
cp -a "$CADDYFILE" "$BACKUP"
cat >> "$CADDYFILE" <<CADDY

# Kadernícky veľkoobchod — súkromne oddelený testovací náhľad.
$DOMAIN {
	encode zstd gzip
	header X-Robots-Tag "noindex, nofollow"
	reverse_proxy $WEB_CONTAINER:80
}
CADDY
if ! docker exec "$PROXY_CONTAINER" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile \
   || ! docker exec "$PROXY_CONTAINER" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile; then
  cp -a "$BACKUP" "$CADDYFILE"; docker rm -f "$WEB_CONTAINER" >/dev/null 2>&1 || true
  echo 'Caddy zlyhal; pôvodná konfigurácia bola obnovená.' >&2; exit 1
fi
echo "Hotovo. Náhľad: https://$DOMAIN"
echo "Záloha Caddy konfigurácie: $BACKUP"
