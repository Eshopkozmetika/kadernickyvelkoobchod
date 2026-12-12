# Architektúra veľkoobchodu a napojenie na Lovare administráciu

Zásada: **web je len tenký, rýchly obchod. Všetky dáta a pravidlá sú v Lovare administrácii.**
Rovnaký vzor už používa Kavičkujem (Frontoffice + Backoffice), preto ho nemeníme.

## Kto čo vlastní
| Údaj | Zdroj pravdy (Lovare admin) | Web robí |
|---|---|---|
| Produkty, kategórie, značky, fotky | Backoffice → Sklad Veľkoobchod | zobrazí |
| Zásoby | Sklad Veľkoobchod | zobrazí skladom / dodanie, pri objednávke rezervuje |
| Cenníky (Základný, Salónny, Partnerský, Individuálny) | Backoffice | zobrazí cenník prihláseného salónu |
| Pravidlá značiek (viditeľnosť, cena, objednávanie) | Backoffice (nastavenie pri značke) | **vynúti na serveri**, nie v prehliadači |
| Salóny, schvaľovanie, cenníková skupina | Adresár | registrácia ide do Adresára ako „čaká na overenie" |
| Objednávky, faktúry, platby | Objednávky, Faktúry, Banka | vytvorí objednávku, zákazník vidí stav a faktúry |
| Akcie (balík 20 farieb + darček) | Marketing / Akcie | načíta pravidlá, server overí podmienku |
| Texty, bannery, stránky | Frontoffice → Veľkoobchod | načíta z `lovare.sk/api/site-content/velkoobchod` |

## Technicky jednoducho
- Web: čistý HTML, CSS a JS bez frameworku (ako teraz). Katalóg sa zostaví do jedného súboru pri nasadení, takže stránky sú rýchle a fungujú aj z disku.
- Server (malý, ako `server/` pri Kavičkujem): prihlásenie, ceny pre konkrétny salón, objednávka. Ceny sa do prehliadača posielajú **až po prihlásení a len pre jeho cenník**.
- Synchronizácia: sklad a ceny sa čítajú z Lovare API (alebo exportu) a ukladajú do vyrovnávacej pamäte. Pri výpadku Lovare obchod ukáže posledné známe údaje a objednávku zaradí do fronty.
- Tri prostredia: test (teraz), ostrá doména, Lovare admin. Nasadenie len cez vetvu a pull request.

## Čo potrebujeme od vás / Lovare
1. Zoznam polí produktu v Lovare (kód, EAN, objem, kategória, značka, fotky) a ako sa exportujú.
2. Ako sú v Lovare vedené cenníky a skupiny zákazníkov (alebo ich tam treba doplniť).
3. Prístup k API alebo popis exportu (čítanie produktov a zásob, zápis objednávky a adresára).
4. Rozhodnutie: schvaľuje salóny obsluha v Adresári Lovare, alebo v samostatnej obrazovke.

## Poradie prác
1. Ukážka a dizajn (hotové).
2. Pripojenie katalógu a zásob zo Skladu Veľkoobchod (len čítanie).
3. Registrácia a prihlásenie napojené na Adresár, ceny podľa cenníka.
4. Objednávka do Lovare, faktúry a stav objednávok.
5. Akcie a balíky, doobjednávanie, ostrá prevádzka.
