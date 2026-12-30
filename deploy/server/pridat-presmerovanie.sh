#!/usr/bin/env bash
# Kadernícky veľkoobchod — doplnenie presmerovania starých adries na už bežiaci OSTRÝ web (spúšťa root, raz).
#   bash deploy/server/pridat-presmerovanie.sh
# Vytvorí /opt/kvo/nginx-kvo.conf a znova spustí kontajner kvo-live s touto konfiguráciou. Súbory webu ostávajú, Caddy sa nemení.
set -Eeuo pipefail
[[ ${EUID} -eq 0 ]] || { echo 'Spusti ako root.' >&2; exit 1; }
C=kvo-live; NET=backend_default; ROOT=/opt/kvo/live
docker inspect "$C" >/dev/null 2>&1 || { echo "Kontajner $C neexistuje — spusti najprv deploy/setup-ostry.sh." >&2; exit 1; }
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
docker rm -f "$C" >/dev/null
docker run -d --name "$C" --restart unless-stopped --network "$NET" \
  --mount "type=bind,src=$ROOT,dst=/usr/share/nginx/html,readonly" \
  --mount "type=bind,src=/opt/kvo/nginx-kvo.conf,dst=/etc/nginx/conf.d/default.conf,readonly" nginx:1.27-alpine >/dev/null
sleep 2
docker exec backend-proxy-1 wget -q -S -O /dev/null -T 10 http://$C:80/stara-adresa-test 2>&1 | grep -i 'location' || { echo 'Presmerovanie sa nepodarilo overiť.' >&2; exit 1; }
echo 'Hotovo: stará adresa sa presmeruje na /#/stary/…'
