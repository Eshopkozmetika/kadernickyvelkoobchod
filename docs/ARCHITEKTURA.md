# Architektúra veľkoobchodu a napojenie na Lovare administráciu

Zásada: **web je len tenký, rýchly obchod. Všetky dáta a pravidlá sú v Lovare administrácii.**
Rovnaký vzor už používa Kavičkujem (Frontoffice + Backoffice), preto ho nemeníme.

## Kto čo vlastní
| Údaj | Zdroj pravdy (Lovare admin) | Web robí |
|---|---|---|
| Produkty, kategórie, značky, fotky | Backoffice → Sklad Veľkoobchod | zobrazí |
| Zásoby | Sklad Veľkoobchod | zobrazí skladom / dodanie, pri objednávke rezervuje |
| Veľkoobchodná a maloobchodná cena | Backoffice (XML export) | zobrazí cenu podľa typu zákazníka |
| Pravidlá značiek (viditeľnosť, cena, objednávanie) | Backoffice (nastavenie pri značke) | **vynúti na serveri**, nie v prehliadači |
| Salóny, schvaľovanie, typ zákazníka | Adresár | registrácia pošle e-mail zamestnancovi, ten schváli v administrácii |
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

### Rozhodnuté (12. 12. 2026)
1. **Dva cenníky:** veľkoobchodná a maloobchodná cena (obe sú v Lovare). Zákazník je buď **veľkoobchod**, alebo **maloobchod** a podľa toho vidí cenu. Cenník sa už nenastavuje pri značke.
2. **Napojenie cez XML:** Lovare už má importy a exporty XML. Web číta XML export produktov, cien a zásob a objednávky odovzdáva XML importom do Lovare. Žiadne nové API netreba.
3. **Schvaľovanie salónov:** nová registrácia pošle zamestnancovi e-mail (firma, IČO, adresa, e-mail, telefón). Zamestnanec údaje overí, v administrácii vyberie typ zákazníka a schváli. Zákazník dostane e-mail o schválení.

### Ešte otvorené
1. **Pravidlá značky** (viditeľnosť, cena, objednávanie): značka je v Lovare len text. Treba miesto, kde sa dajú nastaviť (tabuľka značiek v Lovare alebo administrácia veľkoobchodu).
2. **Farby:** jeden produkt s mnohými variantmi podľa odtieňa, nie 110 samostatných produktov. Potvrdiť, ako to máte vedené.
3. **Formát XML:** ukážka exportu produktov a ukážka importu objednávky, aby sme ich vedeli spracovať.
4. **Údaje na doplnenie:** pri ukážkovom produkte chýba veľkoobchodná cena, objem a fotka.

## Poradie prác
1. Ukážka a dizajn (hotové).
2. Pripojenie katalógu a zásob zo Skladu Veľkoobchod (len čítanie).
3. Registrácia a prihlásenie napojené na Adresár, ceny podľa cenníka.
4. Objednávka do Lovare, faktúry a stav objednávok.
5. Akcie a balíky, doobjednávanie, ostrá prevádzka.


## Pravidlá zobrazenia cien a objednávania
Pravidlo (viditeľnosť produktu, ceny, objednávanie) sa nastavuje pre **značku** a voliteľne prepíše pre **kategóriu v rámci značky** (napr. ceny oxidantov len pre schválených). Ak kategória nemá vlastné pravidlo, platí pravidlo značky. V ostrej verzii ich drží administrácia Lovare alebo administrácia veľkoobchodu a **server ich vynucuje** (demo ich skrýva len v prehliadači).

## Adresy (URL) a indexácia

Každá stránka má vlastnú čistú adresu. Medzery v názvoch sa menia na pomlčky, diakritika sa odstráni. Pomlčky odporúča Google. Ak chcete podčiarkovníky alebo spojené slová (napr. `/tuttofarby`), zmení sa jediná funkcia `slug()`.

| Stránka | Adresa |
|---|---|
| Domov | `/` |
| Značka | `/tutto-farby`, `/nevitaly`, `/puring`, `/fanola`, `/oro-therapy` |
| Značka a typ produktu | `/hc-laboratory/samopny` |
| Kategória | `/farby-a-oxidanty`, `/starostlivost`, `/styling`, `/pomocky-a-elektro`, `/znacky` |
| Podkategória | `/farby-a-oxidanty/oxidanty`, `/starostlivost/sampony` |
| Produkt | `/produkt/oxidant-6-new-tuttocolors-1-l-p12` |
| Sekcie | `/akcie`, `/skolenia`, `/tabulka-odtienov`, `/kosik` |

Ukážka vie adresu aj načítať (priamy odkaz, tlačidlo Späť v prehliadači) a pri každej zmene nastaví názov stránky (`<title>`) a kanonickú adresu (`rel=canonical`).

Na ostrom webe musí server každú takúto adresu vrátiť ako plnú stránku (HTML vygenerované na serveri alebo vopred), nie len prázdnu aplikáciu. Inak ju vyhľadávače neindexujú. Odporúčame tiež `sitemap.xml` a presmerovanie 301 zo starých adries OpenCartu. Na GitHub Pages (ukážka) sa adresy riešia súborom `docs/404.html`, mimo webu cez `#/adresa`.
