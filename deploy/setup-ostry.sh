#!/usr/bin/env bash
# Kadernícky veľkoobchod — jednorazové vytvorenie OSTRÉHO webu (spúšťa root na serveri).
#   bash deploy/setup-ostry.sh
# Predpoklad: DNS záznamy A pre kadernickyvelkoobchod.sk aj www.kadernickyvelkoobchod.sk smerujú na 185.111.88.177.
# Hlavná adresa je www.kadernickyvelkoobchod.sk; adresa bez www sa presmeruje.
set -Eeuo pipefail
DOMAIN="${DOMAIN:-kadernickyvelkoobchod.sk}"
WWW="www.$DOMAIN"
WEB_CONTAINER='kvo-live'
PROXY_CONTAINER='backend-proxy-1'
NETWORK='backend_default'
WEB_ROOT='/opt/kvo/live'
CADDYFILE='/opt/rebos/backend/deploy/Caddyfile'
if [[ ${EUID} -ne 0 ]]; then echo 'Spusti ako root.' >&2; exit 1; fi
[[ -f "$CADDYFILE" ]] || { echo "Nenašiel som $CADDYFILE." >&2; exit 1; }
docker inspect "$PROXY_CONTAINER" >/dev/null 2>&1 || { echo "Caddy kontajner $PROXY_CONTAINER nebeží." >&2; exit 1; }
docker network inspect "$NETWORK" >/dev/null 2>&1 || { echo "Docker sieť $NETWORK neexistuje." >&2; exit 1; }
if grep -Eq "(^|[ ,])($DOMAIN|$WWW)([ ,{]|$)" "$CADDYFILE"; then echo "$DOMAIN alebo $WWW už má Caddy konfiguráciu; nič nemením." >&2; exit 1; fi
if docker inspect "$WEB_CONTAINER" >/dev/null 2>&1; then echo "Kontajner $WEB_CONTAINER už existuje; nič nemením." >&2; exit 1; fi
mkdir -p "$WEB_ROOT" /opt/kvo
# Staré adresy (napr. /olaplex-no-3-hair-perfector-kura-pre-starost-100ml) sa trvalo (301) presmerujú na nový web: /#/stary/<adresa>.
# Web podľa nich nájde produkt alebo značku. Existujúce súbory (index.html, obrázky, robots.txt, sitemap.xml) sa podávajú normálne.
cat > /opt/kvo/nginx-kvo.conf <<'NGINX'
server {
  listen 80;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;
  absolute_redirect off;
  location = / { try_files /index.html =404; }
  location ~* \.(png|jpe?g|webp|gif|svg|ico|css|js|map|txt|xml|woff2?|json)$ { try_files $uri =404; }
  location / { try_files $uri $uri/ @stare; }
  location @stare { return 301 /#/stary$uri; }
}
NGINX
echo '<!doctype html><meta charset="utf-8"><title>Kadernícky veľkoobchod</title>Čoskoro.' > "$WEB_ROOT/index.html"
docker run -d --name "$WEB_CONTAINER" --restart unless-stopped --network "$NETWORK" \
  --mount "type=bind,src=$WEB_ROOT,dst=/usr/share/nginx/html,readonly" \
  --mount "type=bind,src=/opt/kvo/nginx-kvo.conf,dst=/etc/nginx/conf.d/default.conf,readonly" nginx:1.27-alpine >/dev/null
BACKUP="${CADDYFILE}.bak.kvo-ostry.$(date +%Y%m%d%H%M%S)"
cp -a "$CADDYFILE" "$BACKUP"
cat >> "$CADDYFILE" <<CADDY

# Kadernícky veľkoobchod — OSTRÝ web (hlavná adresa s www, bez www sa presmeruje).
$DOMAIN {
	redir https://$WWW{uri} permanent
}
$WWW {
	encode zstd gzip
	reverse_proxy $WEB_CONTAINER:80
}
CADDY
if ! docker exec "$PROXY_CONTAINER" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile \
   || ! docker exec "$PROXY_CONTAINER" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile; then
  cp -a "$BACKUP" "$CADDYFILE"; docker rm -f "$WEB_CONTAINER" >/dev/null 2>&1 || true
  echo 'Caddy zlyhal; pôvodná konfigurácia bola obnovená.' >&2; exit 1
fi
echo "Hotovo. Ostrý web čaká na prvé nasadenie z GitHubu: https://$WWW"
echo "Záloha Caddy konfigurácie: $BACKUP"
