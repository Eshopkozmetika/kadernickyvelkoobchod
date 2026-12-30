#!/bin/bash
# Kadernícky veľkoobchod — nasadenie testovacieho náhľadu z GitHubu (forced command → sudo, beží ako root).
#   kvo-gh-deploy github-kvo   s príkazom: deploy <sha> (tar.gz priečinka site/ cez stdin) | status
# Nahrá obsah balíka do $WEB_ROOT. Pred prepisom robí zálohu. Caddy ani iné weby nemení.
set -uo pipefail
ROLE="${1:-}"; CMD="${SSH_ORIGINAL_COMMAND:-}"
WEB_ROOT=/opt/kvo/preview
BK=/opt/kvo/preview-backups
STATE=/opt/kvo/DEPLOYED
LOG=/var/log/kvo-gh-deploy.log
say() { echo "[$(date +%H:%M:%S)] $*"; }
log() { echo "$(date '+%F %T') | ${ROLE} | ${SSH_CLIENT:-lokálne} | $*" >> "$LOG"; }
die() { echo "STOP: $*" >&2; log "STOP: $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "skript musí bežať cez sudo"
[ "$ROLE" = github-kvo ] || die "neznáma rola '$ROLE'"
read -r -a ARGS <<< "$CMD"; ACTION="${ARGS[0]:-status}"; log "príkaz: ${CMD:-status}"
case "$ACTION" in
  status) echo "test_sha=$(sed -n 's/^sha=//p' "$STATE" 2>/dev/null | head -1)"; ls -la "$WEB_ROOT" 2>&1 | head -8 ;;
  deploy)
    sha="${ARGS[1]:-}"; [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || die "chýba/neplatný commit"
    [ -d "$WEB_ROOT" ] || die "chýba $WEB_ROOT (najprv deploy/setup-preview.sh)"
    mkdir /opt/kvo/.deploy.lock 2>/dev/null || die "iné nasadenie práve beží"
    WORK="$(mktemp -d /var/tmp/kvo-deploy.XXXXXX)"; trap 'rm -rf "$WORK"; rmdir /opt/kvo/.deploy.lock 2>/dev/null' EXIT
    say "1/4 rozbaľujem ${sha:0:12}"
    head -c 100000000 | tar -xz -C "$WORK" || die "balík sa nepodarilo rozbaliť"
    [ -s "$WORK/index.html" ] || die "v balíku chýba index.html"
    [ -z "$(find "$WORK" -type l)" ] || die "balík obsahuje symbolické odkazy"
    say "2/4 záloha starého náhľadu"
    mkdir -p "$BK"; tar -czf "$BK/preview.$(date +%Y%m%d%H%M%S).tar.gz" -C "$WEB_ROOT" . 2>/dev/null
    say "3/4 nahrávam"
    find "$WEB_ROOT" -mindepth 1 -delete
    cp -a "$WORK"/. "$WEB_ROOT"/ || die "súbory sa nenahrali"
    chown -R root:root "$WEB_ROOT"; chmod -R a+rX,go-w "$WEB_ROOT"
    printf 'sha=%s\ndate=%s\n' "$sha" "$(date -Iseconds)" > "$STATE"
    say "4/4 kontrola"
    docker exec backend-proxy-1 wget -q -O /dev/null -T 20 http://kvo-preview:80/index.html || die "kontajner náhľadu neodpovedá"
    ls -1t "$BK"/preview.*.tar.gz 2>/dev/null | tail -n +11 | xargs -r rm -f
    echo "TEST OK ${sha:0:12}"; log "TEST OK $sha" ;;
  *) die "príkaz '$ACTION' nie je povolený (deploy <sha> | status)" ;;
esac
