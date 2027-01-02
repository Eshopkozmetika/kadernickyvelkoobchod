#!/usr/bin/env bash
# Kadernícky veľkoobchod — pridá hlavičky HSTS, X-Content-Type-Options, X-Frame-Options a Referrer-Policy do Caddy bloku www.kadernickyvelkoobchod.sk (spúšťa root na serveri).
#   bash deploy/server/pridat-hsts.sh
# Caddyfile je spoločný s REBOS a je to bind mount jedného súboru: nikdy `sed -i`. Zapisuje sa na mieste, pred tým záloha,
# po zápise kontrola a načítanie; pri chybe sa vráti pôvodný obsah.
set -Eeuo pipefail
CADDYFILE='/opt/rebos/backend/deploy/Caddyfile'
PROXY_CONTAINER='backend-proxy-1'
[[ ${EUID} -eq 0 ]] || { echo 'Spusti ako root.' >&2; exit 1; }
[[ -f "$CADDYFILE" ]] || { echo "Nenašiel som $CADDYFILE." >&2; exit 1; }
if awk '/^www\.kadernickyvelkoobchod\.sk[ ]*\{/{f=1} f&&/Strict-Transport-Security/{found=1} f&&/^\}/{f=0} END{exit !found}' "$CADDYFILE"; then
  echo 'HSTS už v bloku www.kadernickyvelkoobchod.sk je; nič nemením.'; exit 0
fi
BACKUP="${CADDYFILE}.bak.hsts.$(date +%Y%m%d%H%M%S)"
cp -a "$CADDYFILE" "$BACKUP"
python3 - "$CADDYFILE" <<'PY'
import re, sys
p = sys.argv[1]
with open(p, 'r+', encoding='utf-8') as f:
    s = f.read()
    m = re.search(r'^www\.kadernickyvelkoobchod\.sk[ ]*\{[ ]*\n', s, re.M)
    if not m:
        sys.exit('Blok www.kadernickyvelkoobchod.sk sa nenašiel.')
    blok = ('\theader {\n\t\tStrict-Transport-Security "max-age=31536000"\n\t\tX-Content-Type-Options "nosniff"\n'
            '\t\tX-Frame-Options "SAMEORIGIN"\n\t\tReferrer-Policy "strict-origin-when-cross-origin"\n\t}\n')
    s = s[:m.end()] + blok + s[m.end():]
    f.seek(0); f.write(s); f.truncate()
PY
if ! docker exec "$PROXY_CONTAINER" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile \
   || ! docker exec "$PROXY_CONTAINER" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile; then
  cat "$BACKUP" > "$CADDYFILE"; echo 'Caddy zlyhal; pôvodná konfigurácia bola obnovená.' >&2; exit 1
fi
echo "Hotovo. Záloha: $BACKUP"
echo 'Kontrola: curl -sI https://www.kadernickyvelkoobchod.sk | grep -i strict'
