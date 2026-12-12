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

## Polia produktu v Lovare a ich použitie vo veľkoobchode
Zdroj: obrazovky Sklad → produkt (príklad Maria Nila Pure Volume šampón 350 ml, SKU MN3610).

| Pole v Lovare | Použitie na webe |
|---|---|
| Názov, Značka, Stav (aktívny / archivovaný) | názov, filter značky; archivované sa nezobrazia |
| Kategória, Ďalšie kategórie | filter Zameranie a menu |
| Sadzba DPH | ceny s DPH / bez DPH pre profesionálov |
| Poradie na webe | zoradenie |
| Štítky na webe (Novinka, Obľúbený, Najpredávanejší, Darčekový tip, Vianočná edícia, Limitovaná edícia, Top 10) | značky na karte (najviac 2) |
| Krátky popis (web listing, 160 až 220 znakov) | karta produktu |
| Podrobný popis | stránka produktu (bez zdravotných tvrdení) |
| Obrázky | fotky |
| Parametre (kľúč a hodnota) | vlastnosti, filtre (napr. koncentrácia oxidantu, účel) |
| SEO, adresa (slug) | adresa stránky |
| **Variant**: SKU, Katalógové číslo, Čiarový kód, Objem (ml), Odtieň, Veľkosť, Hmotnosť | objem na karte, **odtieň = riadok tabuľky odtieňov**, kód a EAN na rýchlu objednávku a skenovanie |
| Veľkoobchodná cena, Maloobchodná cena, Nákupná cena | veľkoobchodná cena sa zobrazí po schválení; ostatné sa na web **nikdy neposielajú** |
| Zásoba (ks), šarže a spotreba | skladom / nedostupné; zásoba je spoločná pre všetky e-shopy |
| Predáva sa aj v: Archív, Hair Clinic, Sklad Kavičkujem, Sklad Lovare, **Sklad Veľkoobchod** | do veľkoobchodu sa dostane len produkt so zaškrtnutým Skladom Veľkoobchod |

### Čo v Lovare chýba a treba rozhodnúť
1. **Jedna veľkoobchodná cena.** Ukážka počíta s cenníkmi Základný, Salónny, Partnerský, Individuálny. Možnosti: (a) pridať do Lovare viac cenových polí alebo cenníky, (b) ponechať jednu cenu a zľavu v % nastaviť pri salóne v Adresári. Odporúčam (b) na začiatok.
2. **Pravidlá značky** (viditeľnosť, cena, objednávanie) nemajú v Lovare miesto, značka je len text. Navrhujem malú tabuľku značiek v Lovare, alebo nastavenie v administrácii veľkoobchodu.
3. **Farby po odtieňoch:** jeden produkt s mnohými variantmi (pole Odtieň), nie 110 samostatných produktov. Overiť, ako to máte vedené.
4. **Údaje na doplnenie:** pri ukážkovom produkte je veľkoobchodná aj nákupná cena prázdna, chýba objem a fotky.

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
