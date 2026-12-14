# Akcie, balíky a darčeky: kto čo rieši

Zásada: **pravidlo akcie spravuje administrácia Lovare, web ho len zobrazí a navrhne výber, objednávku vyhodnotí server.**
Web v ukážke počíta podmienky len na pohodlie kaderníka, nikdy nie na záväzné rozhodnutie.

## Pravidlo akcie (uložené v Lovare)
Príklad zodpovedá akcii Tutto 20 ks z pôvodného e-shopu (zobrazuje sa aj v administrácii ukážky):
- id a názov akcie, značka (Tutto Farby), platnosť od – do,
- podmienka: produkty typu farba, počet min a max (20),
- cena balíka s DPH (v ukážke 79 €, skutočná cena sa doplní z Lovare),
- darček: buď predvolená sada (Oxidant 6 % Tutto Color 1000 ml a Maska KeepColor 500 ml), alebo výber z ponuky do rozpočtu (v ukážke 30 € z HC Laboratory),
- riadky darčeka: cena 0 €, zľava 100 %.

## Ako vyzerá objednávka pre sklad a účtovníctvo
Akcia sa do objednávky rozloží na obyčajné riadky, aby ich Lovare vedelo spracovať bez špeciálnej logiky:

| Typ | Produkt | ks | Cena MJ | Zľava | Spolu | Akcia |
|---|---|---|---|---|---|---|
| platená | Tutto Color 6-2 | 3 | 5,99 € | rovnaké % na všetky farby | podľa zľavy | tutto-20 |
| platená | Tutto Color 6-0 FRUITY | 2 | 6,90 € | rovnaké % | podľa zľavy | tutto-20 |
| darček | Oxidant 6 % 1000 ml | 1 | 6,90 € | 100 % | 0,00 € | tutto-20 |
| darček | Maska KeepColor 500 ml | 1 | cena z Lovare | 100 % | 0,00 € | tutto-20 |

- Súčet platených riadkov sa presne rovná cene balíka. Zľava v % sa rozpočíta na všetky farby a zaokrúhlenie sa dorovná na poslednom riadku.
- Darčeky sú samostatné riadky, preto ich sklad odpíše a účtovníctvo ich vidí za 0 €.
- Každý riadok nesie id akcie, takže sa dá spätne vyhľadať, ktoré objednávky patria k akcii.

## Čo overí server pri odoslaní
1. Akcia je platná a zákazník je oprávnený (schválený salón).
2. Počet farieb presne zodpovedá podmienke.
3. Darčeky sú z povolenej ponuky a v rozpočte.
4. Ceny a zľavy sa prepočítajú zo skladu, nie z čísel poslaných prehliadačom.
5. Darčeky sú skladom. Ak nie, zákazník dostane upozornenie a zvolí náhradu.

## Ako kaderník vyberá farby (v ukážke)
- Odtiene sa vyberajú len klikaním v tabuľke odtieňov: klik = +1 ks, podržanie prsta (na počítači pravé tlačidlo myši) = −1 ks. Rýchle zadávanie kódov sme zrušili, kaderníci by ho nepochopili.
- Rovnaká tabuľka je v balíku akcie (20 farieb + darček, 15 farieb + 3 zadarmo) aj na samostatnej stránke Tabuľka odtieňov.
- Pod tabuľkou je spodný pruh s počtom odtieňov a tlačidlami „Vynulovať výber" a „Pridať do košíka", aby kaderník mohol hneď pokračovať.

## Neznáme údaje
Cena, kód výrobku, popis, doprava, splatnosť a poplatky, ktoré ešte nemáme z Lovare, sa zákazníkovi nezobrazujú (alebo je napísané „cena sa upresní"). Chýbajúce údaje sú zapísané v administrácii a v dokumentácii, nie na verejných stránkach. Test v `tools/test-web.mjs` kontroluje, že na verejných stránkach nezostane žiadny text v hranatých zátvorkách.

## Otvorené
- Skutočná cena balíka Tutto 20 ks (na starom webe je skrytá, zobrazuje 0,00 €).
- Cena Masky KeepColor 500 ml.
- Spôsob zadania akcie v Lovare (modul Marketing, alebo samostatná tabuľka) a tvar XML pre riadky s darčekmi.
