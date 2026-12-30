#!/bin/bash
# Kadernícky veľkoobchod — jednorazová inštalácia nasadzovania z GitHubu (spúšťa root).
#   bash deploy/server/install-kvo-gh-deploy.sh
# Predpoklad: prebehol deploy/setup-preview.sh a existuje používateľ deployer.
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
BIN=/usr/local/sbin/kvo-gh-deploy
SUDOERS=/etc/sudoers.d/kvo-gh-deploy
GHKEY=/root/kvo-github-deploy
say() { echo "[$(date +%H:%M:%S)] $*"; }
die() { echo "CHYBA: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die "spusti ako root"
[ -f "$SRC/kvo-gh-deploy.sh" ] || die "chýba kvo-gh-deploy.sh"
getent passwd deployer >/dev/null || die "používateľ deployer neexistuje"
docker inspect kvo-preview >/dev/null 2>&1 || die "nebeží kontajner kvo-preview (najprv deploy/setup-preview.sh)"
say "1) skript a sudo"
bash -n "$SRC/kvo-gh-deploy.sh" || die "skript má chybu syntaxe"
install -o root -g root -m 755 "$SRC/kvo-gh-deploy.sh" "$BIN"
touch /var/log/kvo-gh-deploy.log && chmod 640 /var/log/kvo-gh-deploy.log
cat > "$SUDOERS.new" <<EOT
Defaults!$BIN env_keep += "SSH_ORIGINAL_COMMAND SSH_CLIENT"
deployer ALL=(root) NOPASSWD: $BIN github-kvo
EOT
visudo -cf "$SUDOERS.new" >/dev/null || { rm -f "$SUDOERS.new"; die "sudoers neprešiel kontrolou"; }
install -m 440 "$SUDOERS.new" "$SUDOERS"; rm -f "$SUDOERS.new"
say "2) kľúč pre GitHub"
AK="$(getent passwd deployer | cut -d: -f6)/.ssh/authorized_keys"
NEWKEY=0
[ -f "$GHKEY" ] || { ssh-keygen -t ed25519 -N "" -C "kvo-github-actions" -f "$GHKEY" -q; NEWKEY=1; }
KEY="$(awk '{print $1" "$2}' "$GHKEY.pub")"
grep -qF "$KEY" "$AK" || { cp -p "$AK" "$AK.bak-$(date +%Y%m%d-%H%M%S)"; echo "command=\"sudo -n $BIN github-kvo\",restrict $KEY kvo-github" >> "$AK"; }
echo; echo "================ HOTOVO ================"
if [ "$NEWKEY" = 1 ]; then
  echo " Nový kľúč je v súbore $GHKEY (na obrazovku sa zámerne nevypisuje)."
  echo " Skopíruj ho:  cat $GHKEY   → GitHub → nový repozitár → Settings → Secrets and variables → Actions → New repository secret → DEPLOY_SSH_KEY → potom napíš clear"
else
  echo " Kľúč sa nemenil."
fi
