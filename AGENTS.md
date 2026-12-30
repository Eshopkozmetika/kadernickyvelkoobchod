# Kadernícky veľkoobchod — pracovné pravidlá (ľudia aj AI agenti)

- Komunikácia s majiteľom: po slovensky, stručne a konkrétne. Prvá veta hovorí, či je zmena len na teste, alebo na `main`.
- Web je jeden súbor `site/index.html`. Nikdy nepushuj priamo do `main`: pracuj na vetve `claude/<téma>`. Push takejto vetvy spustí test a nasadí zmenu na testovaciu adresu (postup: `docs/NASADENIE.md`).
- Pred pushom spusti `node tools/test-web.mjs` a pozri si snímky (`node tools/shot.mjs 1440` aj `390`) — kontroluj vzhľad na obraze, nie len v kóde.
- Žiadne vymyslené ceny, recenzie ani čísla. Ukážkové hodnoty musia byť označené „ukážka“; skutočné ceny len z podkladov majiteľa.
- Ochrana cien v ukážke je len v prehliadači. V reálnom e-shope musí oprávnenia vynucovať server.
- Texty po slovensky, s diakritikou.
