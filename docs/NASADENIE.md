# Nasadenie testovacej stránky (Kadernícky veľkoobchod)

Rovnaký postup ako pri Kavičkujem: push vetvy `claude/<téma>` do GitHubu spustí workflow **Test** (`.github/workflows/test.yml`), ktorý web otestuje v prehliadači a nahrá cez SSH na server.

## Jednorazové nastavenie (robí majiteľ)
1. **DNS:** záznam A pre testovaciu adresu (napr. `test.kadernickyvelkoobchod.sk`) → `185.111.88.177`.
2. **GitHub:** v organizácii Eshopkozmetika vytvoriť nový **prázdny** repozitár (napr. `kadernickyvelkoobchod`), nahrať do neho obsah tohto priečinka (`git init`, `git add .`, `git commit`, `git push`).
3. **Server (ako root):** dostať obsah tohto priečinka na server a spustiť:
   ```
   DOMAIN=test.kadernickyvelkoobchod.sk bash deploy/setup-preview.sh
   bash deploy/server/install-kvo-gh-deploy.sh
   ```
   Prvý skript vytvorí kontajner `kvo-preview` a pridá blok do Caddy (so zálohou a kontrolou). Druhý nainštaluje obmedzené nasadzovanie a vytvorí kľúč `/root/kvo-github-deploy`.
4. **GitHub tajný kľúč:** repozitár → Settings → Secrets and variables → Actions → New repository secret → názov `DEPLOY_SSH_KEY` → obsah súboru `/root/kvo-github-deploy` (`cat`, vložiť, potom `clear`).
5. Actions → Test → Run workflow. Úspech vypíše `TEST OK <commit>`.

Bez kroku 4 workflow web len otestuje a nasadenie preskočí.

## Čo sa nasadzuje
Obsah priečinka `site/` (`index.html`). Server pred každým prepisom urobí zálohu do `/opt/kvo/preview-backups/` (ostáva 10). Iné weby (Lovaré, Hair Clinic, Kavičkujem) sa nemenia.

## Lokálne
- Otvoriť `site/index.html` v prehliadači (dvojklik).
- `npm i --no-save playwright` a `node tools/test-web.mjs` spustí testy (nastaviť `PW_CHROME` na cestu k Chrome, ak nie je stiahnutý Chromium).
- `node tools/shot.mjs 1440` a `node tools/shot.mjs 390` uložia snímky do `shots/` na kontrolu vzhľadu.

# Ostrý web (www.kadernickyvelkoobchod.sk)

Ostrý web sa nasadzuje **len ručne majiteľom**: GitHub → Actions → **Ostrý web** → Run workflow → do poľa napíš `NASADIT`. Berie sa vetva `main` (najprv musí majiteľ zlúčiť Pull request). Push nikdy nenasadzuje na ostro.

## Jednorazové nastavenie (robí majiteľ)
1. **DNS:** záznamy A pre `kadernickyvelkoobchod.sk` aj `www.kadernickyvelkoobchod.sk` → `185.111.88.177`. Hlavná adresa je s `www`, adresa bez `www` sa presmeruje.
2. **Lovaré:** musí byť na produkcii verzia, ktorá povoľuje túto doménu (lib/siteOrigins.ts) a Frontoffice veľkoobchodu.
3. **Server (root):**
   ```
   bash deploy/setup-ostry.sh
   bash deploy/server/install-kvo-ostry-deploy.sh
   ```
   Prvý skript vytvorí kontajner `kvo-live` a blok v Caddy (so zálohou, kontrolou a návratom pri chybe). Druhý nainštaluje obmedzené nasadzovanie a vytvorí kľúč `/root/kvo-ostry-github-deploy`.
4. **GitHub tajný kľúč:** Settings → Secrets and variables → Actions → New repository secret → `KVO_OSTRY_DEPLOY_SSH_KEY` → obsah `/root/kvo-ostry-github-deploy`.
5. Actions → Ostrý web → Run workflow. Úspech vypíše `OSTRY OK <commit>`.

## Čo workflow robí
Otestuje web v prehliadači, doplní `canonical`, `robots.txt` a `sitemap.xml`, skontroluje, že tam nie je `noindex`, nahrá `site/` a overí, že živý web zodpovedá nasadenej verzii a adresa bez `www` presmerováva. Server pred prepisom zálohuje do `/opt/kvo/live-backups/` (ostane 10).

## Návrat k predchádzajúcej verzii
Posledné zálohy sú v `/opt/kvo/live-backups/live.<čas>.tar.gz`. Rozbaliť do `/opt/kvo/live` (root), alebo znova spustiť Ostrý web po oprave.
