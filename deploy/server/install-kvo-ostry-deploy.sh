#!/bin/bash
# Kadernícky veľkoobchod — jednorazová inštalácia nasadzovania z GitHubu (spúšťa root).
#   bash deploy/server/install-kvo-ostry-deploy.sh
# Predpoklad: prebehol deploy/setup-ostry.sh a existuje používateľ deployer.
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
BIN=/usr/local/sbin/kvo-ostry-deploy
SUDOERS=/etc/sudoers.d/kvo-ostry-deploy
GHKEY=/root/kvo-ostry-github-deploy
say() { echo "[$(date +%H:%M:%S)] $*"; }
die() { echo "CHYBA: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die "spusti ako root"
[ -f "$SRC/kvo-ostry-deploy.sh" ] || die "chýba kvo-ostry-deploy.sh"
getent passwd deployer >/dev/null || die "používateľ deployer neexistuje"
docker inspect kvo-live >/dev/null 2>&1 || die "nebeží kontajner kvo-live (najprv deploy/setup-ostry.sh)"
say "1) skript a sudo"
bash -n "$SRC/kvo-ostry-deploy.sh" || die "skript má chybu syntaxe"
install -o root -g root -m 755 "$SRC/kvo-ostry-deploy.sh" "$BIN"
touch /var/log/kvo-ostry-deploy.log && chmod 640 /var/log/kvo-ostry-deploy.log
cat > "$SUDOERS.new" <<EOT
Defaults!$BIN env_keep += "SSH_ORIGINAL_COMMAND SSH_CLIENT"
deployer ALL=(root) NOPASSWD: $BIN github-kvo-ostry
EOT
visudo -cf "$SUDOERS.new" >/dev/null || { rm -f "$SUDOERS.new"; die "sudoers neprešiel kontrolou"; }
install -m 440 "$SUDOERS.new" "$SUDOERS"; rm -f "$SUDOERS.new"
say "2) kľúč pre GitHub"
AK="$(getent passwd deployer | cut -d: -f6)/.ssh/authorized_keys"
NEWKEY=0
[ -f "$GHKEY" ] || { ssh-keygen -t ed25519 -N "" -C "kvo-ostry-github-actions" -f "$GHKEY" -q; NEWKEY=1; }
KEY="$(awk '{print $1" "$2}' "$GHKEY.pub")"
grep -qF "$KEY" "$AK" || { cp -p "$AK" "$AK.bak-$(date +%Y%m%d-%H%M%S)"; echo "command=\"sudo -n $BIN github-kvo-ostry\",restrict $KEY kvo-ostry-github" >> "$AK"; }
echo; echo "================ HOTOVO ================"
if [ "$NEWKEY" = 1 ]; then
  echo " Nový kľúč je v súbore $GHKEY (na obrazovku sa zámerne nevypisuje)."
  echo " Skopíruj ho:  cat $GHKEY   → GitHub → nový repozitár → Settings → Secrets and variables → Actions → New repository secret → KVO_OSTRY_DEPLOY_SSH_KEY → potom napíš clear"
else
  echo " Kľúč sa nemenil."
fi
