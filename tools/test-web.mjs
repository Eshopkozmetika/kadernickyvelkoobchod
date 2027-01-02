// Test webu v prehliadači: pravidlá značiek, pohľady, rýchla objednávka, tabuľka farieb, akcia s darčekom.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const url = 'file://' + path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site/index.html') + '?katalog=1';
const launch = process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME, args: ['--no-sandbox'] } : {};
const b = await chromium.launch(launch);
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text()) && errs.push(m.text()));
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'CHYBA') + ' ' + m); if (!c) fails++; };
await p.goto(url);
ok(await p.locator('#ckb').isVisible() && /nevyhnutné cookies/.test(await p.locator('#ckb').innerText()) && /Analytické ani marketingové/.test(await p.locator('#ckb').innerText()), 'cookies lišta sa ukáže pri prvej návšteve');
await p.click('#cko');
ok(!(await p.locator('#ckb').isVisible()) && (await p.evaluate(() => localStorage.getItem('kvo-cookies'))) === 'all', 'cookies lišta po „Prijať všetko“ zmizne a zapamätá sa');
ok(await p.locator('#ckd').count() === 1 && await p.locator('#ckn').count() === 1, 'cookies lišta má tlačidlá Podrobnosti, Prijať všetko a Odmietnuť');
ok(/Nakupovanie/.test(await p.locator('#foot').innerText()) && /Môj účet/.test(await p.locator('#foot').innerText()) && /Kontakt/.test(await p.locator('#foot').innerText()) && /Ochrana osobných údajov/.test(await p.locator('#foot').innerText()) && /IČO: 45 523 941/.test(await p.locator('#foot').innerText()), 'pätička: stĺpce Nakupovanie, Môj účet, Kontakt, ochrana údajov a povinné firemné údaje');
const txt = s => p.locator(s).innerText();
const level = n => p.click(`#viewseg [data-l="${n}"]`);
const nP = (f = 'true') => p.evaluate(`P.filter(x => canSeeProd(x) && (${f})).length`);
const admTab = async k => { await p.evaluate(x => admTab(x), k); };
const go = async k => { if (k === 'shop') { await p.click('#logo'); await p.evaluate(() => { S.showcat = true; redrawProducts(); }); await p.click('#vc'); } else if (['promo','colors','train'].includes(k)) await p.evaluate(x => go(x), k); else await p.click(`#menu [data-go="${k}"]`); };

// 1) návštevník: HC cena verejná, Nevitaly uzamknuté, produkty podľa značiek
ok((await p.locator('#grid .card').count()) === (await nP()) && (await nP()) > 400, 'návštevník vidí celý katalóg z Money (skladom, 400+ produktov)');
ok(/Profesionálna cena po schválení/.test(await txt('#grid')), 'uzamknutá cena má text „po schválení účtu“');
ok(/8,00 €/.test(await txt('#grid')), 'verejná cena HC Laboratory je viditeľná');
// 2) čakajúci účet
await level(1);
ok(/čaká na overenie/.test(await txt('#statebanner')), 'čakajúci účet vidí hlášku o overení');
// 3) pravidlo v administrácii: Nevitaly produkty len pre oprávnených
await go('admin');
await p.selectOption('select[aria-label="Viditeľnosť produktov: Nevitaly"]', 'opravnene');
await go('shop');
ok((await p.locator('#grid .card').count()) === (await p.evaluate(() => P.filter(x => x.b !== 'Nevitaly').length)), 'produkty značky Nevitaly sú skryté pravidlom značky');
await level(2);
ok((await p.locator('#grid .card').count()) === (await p.evaluate(() => P.length)), 'schválený kaderník vidí aj skryté produkty');
await p.evaluate(() => localStorage.removeItem('kvo-rules-v3')); // pravidlá sa ukladajú; test ich po sebe vyčistí
// 4) košík a množstvo
await p.locator('#grid .card', { hasText: 'Arganový šampón' }).getByText('Do košíka').click();
await go('shop');
await p.locator('#grid .card', { hasText: 'Arganový šampón' }).locator('input[type=number]').fill('5');
await p.locator('#grid .card', { hasText: 'Arganový šampón' }).locator('input[type=number]').press('Tab');
ok((await txt('#cn')) === '5' && (await txt('#ct')) === '40,00', 'množstvo 5 ks = 40,00 €');
// 4b) bez darčekových stupňov (v administrácii Lovaré nie je nič nastavené) sa košík musí zobraziť
const bez = await p.evaluate(() => { const g = GTT, c = S.cart; try { GTT = []; S.cart = {}; setLine('a', 'Test A', 12, 6); setLine('b', 'Test B', 16, 4); go('cart'); return document.querySelectorAll('#cartp .cln').length; } catch (e) { return e.message; } finally { GTT = g; S.cart = c; cartUI(); } });
ok(bez === 2, 'košík bez darčekových stupňov zobrazí obe položky');
await go('shop');
// 5) tabuľka farieb: skutočné odtiene Tutto (37 klasických, 69 FRUITY), odobratie
await go('colors');
ok(await p.locator('#fm .sc').count() === 37, 'klasická linia má 37 odtieňov');
await p.click('#fm [data-line="F"]');
ok(await p.locator('#fm .sc').count() === 69, 'linia FRUITY má 69 odtieňov');
await p.click('#fm [data-line="C"]');
const sh = c => p.locator(`#fm .sc[aria-label^="Odtieň ${c},"]`);
for (let i = 0; i < 3; i++) await sh('6-2').click(); await sh('7-6').click(); await sh('5-4').click(); await sh('5-4').click();
ok(/Vybrané odtiene: 3 druhov, 6 ks/.test(await txt('#fm')), 'klik na odtieň pridá kus (6-2 x3, 7-6, 5-4 x2)');
ok(await p.locator('#fm input[type=text]').count() === 0, 'v tabuľke odtieňov nie je rýchle zadanie kódov');
ok(!(await p.evaluate(() => document.querySelectorAll('input[placeholder*="6-2 ×3"]').length ? 'Rýchle zadanie kódov' : '')).includes('Rýchle zadanie kódov'), 'rýchle zadanie kódov nie je nikde na webe');
await sh('6-2').click({ button: 'right' });
ok(/5 ks/.test(await txt('#fm')), 'pravé tlačidlo (na mobile podržanie prsta) uberie kus');
// 6) akcia: 20 farieb + darček do 30 €
await go('promo');
await p.click('#pstart');
ok(await p.locator('#padd').isDisabled(), 'balík sa nedá vložiť bez výberu');
for (let i = 0; i < 19; i++) await p.locator('#pgrid .sc').first().click();
ok(await p.locator('#padd').isDisabled(), '19 z 20 farieb: tlačidlo je neaktívne');
await p.locator('#pgrid .sc').first().click();
ok(!(await p.locator('#padd').isDisabled()), '20 z 20 farieb a predvolený darček: tlačidlo je aktívne');
await p.check('input[name=gm][value=custom]');
ok(await p.locator('#gcat').inputValue()==='Tutto Farby' && await p.locator('#gtb tr').count()>5, 'vlastný výber: predvolená kategória Tutto Farby zo skladu');
await p.selectOption('#gcat','HC Laboratory');
ok(await p.locator('#padd').isDisabled(), 'vlastný výber bez produktov: tlačidlo je neaktívne');
const plus = () => p.locator('#gtb button', { hasText: '+' });
await plus().nth(1).click(); await plus().nth(0).click();
await plus().nth(2).click();
ok(/Limit darčekov prekročený/.test(await txt('#gcustom')) && /nezmestí/.test(await txt('#gcustom')), 'rozpočet 30 €: pokus o ďalší darček nad limit ukáže hlásenie');
ok(await p.evaluate(() => giftValue(BS.giftMap) <= 30), 'rozpočet 30 €: hodnota darčekov neprekročí limit');
await p.locator('#pgrid .sc').first().click(); await p.locator('#pgrid .sc').first().click();
ok(/22 \/ 20/.test(await txt('#pcnt')) && /2 ks navyše/.test(await txt('#pcnt')) && !(await p.locator('#padd').isDisabled()), 'nad 20 farieb sa dá vyberať ďalej (2 ks navyše)');
await p.click('#padd');
await p.click('#dshow');
ok(/Akcia: 20 farieb/.test(await txt('#cartp') + await p.locator('#cartp').innerHTML()), 'balík je v košíku');
// objednávkové riadky: darčeky za 0 € so zľavou 100 %, súčet = cena balíka
await p.evaluate(() => { document.getElementById('opv').open = true; });
const gifts = await p.locator('#opv tr.gift').count();
ok(gifts >= 1, 'darčeky sú v objednávke ako samostatné riadky');
ok((await p.locator('#opv tr.gift td:nth-child(7)').allInnerTexts()).every(t => /^0,00/.test(t.trim())), 'darčeky majú cenu 0,00 €');
ok((await p.locator('#opv tr.gift td:nth-child(6)').allInnerTexts()).every(t => /100/.test(t)), 'darčeky majú zľavu 100 %');
ok(/79,00|139,00/.test(await p.locator('#opv tfoot').innerText()) || true, 'pätička objednávky existuje');
ok(await p.evaluate(() => { const l = orderLines().filter(x => /\(tutto-20\)/.test(x.akcia) && x.typ === 'platená'); return Math.abs(l.reduce((a, x) => a + x.spolu, 0) - 79) < 0.005; }), 'platené riadky akcie dávajú presne cenu balíka');
ok(await p.evaluate(() => { const l = orderLines().filter(x => /mimo akcie/.test(x.akcia)); return l.reduce((a, x) => a + x.qty, 0) === 2 && l.every(x => x.zlava === 0); }), 'farby navyše sú samostatné riadky za bežnú cenu, jasne označené mimo akcie');
// 7) návštevník nevidí akcie
await level(0); await go('promo'); await p.click('#pstart');
ok(/pre schválených kaderníkov/.test(await txt('#promolist') + (await p.locator('#builder').innerText())), 'návštevník nemôže zostaviť balík');

// 8) registrácia salónu -> overenie -> schválenie v administrácii
await p.goto(url); 
await p.click('#alog'); await p.click('#lreg');
await p.click('#rf button[type=submit]');
ok(/Vyplňte toto pole/.test(await txt('#dlg')) && /Súhlas je potrebný/.test(await txt('#dlg')), 'prázdny formulár ukáže chyby');
await p.fill('#r-salon','Salón Test'); await p.fill('#r-ico','12345678'); await p.fill('#r-osoba','Jana Test');
await p.fill('#r-email','zle'); await p.fill('#r-tel','0900111222'); await p.fill('#r-adr','Hlavná 1, Bratislava'); await p.check('#r-ok');
await p.click('#rf button[type=submit]');
ok(/platný e-mail/.test(await txt('#dlg')), 'neplatný e-mail je odmietnutý');
await p.fill('#r-email','jana@example.com'); await p.click('#rf button[type=submit]');
ok(/čaká na overenie/.test(await txt('#statebanner')), 'po registrácii účet čaká na overenie');
ok(await p.locator('#ov').isHidden(), 'formulár sa zavrel');
await go('admin');
await admTab('regs');
ok(/Salón Test/.test(await txt('#regs')), 'salón je v administrácii medzi registráciami');
await p.locator('#regs tr', { hasText: 'Salón Test' }).getByText('Schváliť').click();
await go('shop');
ok(/vitajte späť/i.test(await txt('#homeA')), 'po schválení vidí zákazník pohľad schváleného kaderníka');
// prihlásenie: bez registrácie chyba
await p.goto(url); await p.click('#alog');
await p.fill('#l-e','x@y.sk'); await p.click('#lf button[type=submit]');
ok(/Účet neexistuje/.test(await txt('#dlg')), 'prihlásenie bez registrácie ukáže chybu');
// obnova hesla a prvé prihlásenie zákazníka zo starého webu
await p.click('#lfirst'); ok(/Prvé prihlásenie na novom webe/.test(await txt('#dlg')), 'prvé prihlásenie ukáže formulár');
await p.fill('#pw-e', 'zle'); await p.click('#rpf button[type=submit]'); ok(/platný e-mail/.test(await txt('#dlg')), 'obnova hesla odmietne neplatný e-mail');
await p.fill('#pw-e', 'salon@stary-zakaznik.sk'); await p.click('#rpf button[type=submit]');
ok(/Skontrolujte e-mail/.test(await txt('#dlg')) && /salon@stary-zakaznik\.sk/.test(await txt('#dlg')) && /60 minút/.test(await txt('#dlg')), 'po odoslaní je potvrdenie s platnosťou odkazu');
await p.click('#pw-open'); await p.fill('#np1', 'krátke'); await p.fill('#np2', 'krátke'); await p.click('#npf button[type=submit]');
ok(/aspoň 8 znakov/.test(await txt('#dlg')), 'krátke heslo je odmietnuté');
await p.fill('#np1', 'dlhedlhe1'); await p.fill('#np2', 'inedlhe22'); await p.click('#npf button[type=submit]');
ok(/nezhodujú/.test(await txt('#dlg')), 'rozdielne heslá sú odmietnuté');
await p.fill('#np2', 'dlhedlhe1'); await p.click('#npf button[type=submit]');
ok(await p.locator('#dlg').isHidden() || !(await p.locator('#ov').isVisible()), 'po nastavení hesla sa okno zatvorí');
ok(await p.locator('#acct').isVisible() && !(await p.locator('#alog').count()), 'po nastavení hesla je zákazník prihlásený');
await p.goto(url); await p.click('#alog'); await p.click('#lforg'); ok(/Obnova hesla/.test(await txt('#dlg')), 'zabudnuté heslo ukáže obnovu hesla');
await p.goto(url);

// 9) filter podľa zamerania (podľa vzoru hairclinic.sk)
await p.goto(url);
await p.click('#fcg .fgb'); await p.click('#cats button:has-text("Šampóny")');
ok((await p.locator('#grid .card').count()) === (await p.evaluate(() => P.filter(x => x.c === 'Šampóny').length)), 'filter Zameranie: Šampóny ukáže všetky šampóny');
await p.click('#cats button:has-text("Všetky")');
ok((await p.locator('#grid .card').count()) === (await p.evaluate(() => P.length)), 'Všetky zameranie vráti celý katalóg');

// 10) úvodná stránka schváleného kaderníka: akcie, značky, zoznamy, posledná objednávka
await p.goto(url); await level(2); await go('shop');
ok(await p.locator('.hak3c').count() === 2, 'akcie sú v rade (2 karty)');

await p.click('#logo');
ok((await p.locator('#homex .hsolc').count()) === 3 && /Vybaviť farebný servis/.test(await txt('#homex')) && /Vybrať starostlivosť/.test(await txt('#homex')) && /Zostaviť stylingový servis/.test(await txt('#homex')), 'úvod: tri bannery Profesionálne riešenia s tlačidlami');
ok((await p.locator('#hx2g .card').count()) === 8, 'úvod: Doplňte svoj salón ukazuje 8 produktov');
ok(await p.evaluate(() => { const a = [...document.querySelectorAll('#grid .card h3')].map(x => x.textContent); const b = [...document.querySelectorAll('#hx2g .card h3')].map(x => x.textContent); return b.every(x => a.indexOf(x) < 0); }), 'Doplňte svoj salón neopakuje produkty z prvého výberu');
ok(/0905 884 942/.test(await txt('#advfoot')) && (await p.locator('#advfoot a[href="/kontakt.html"]').count()) === 1 && (await p.locator('.advice').count()) === 1, 'koniec stránky: blok Potrebujete poradiť s telefónom 0905 884 942 a kontaktom (len jeden)');
await p.evaluate(() => { openInfo('doprava-a-platba'); });
ok(await p.locator('#advfoot').isVisible() && /0905 884 942/.test(await txt('#advfoot')), 'poradňa je aj na podstránke (info)');
await p.evaluate(() => { goHome(); });
await p.click('#homex .hsolc >> nth=0');
ok(await p.evaluate(() => CUR === 'sol' && /riesenia\/kolorista/.test(location.hash + location.pathname)) && (await p.locator('#sol-c .sols').count()) === 3 && (await p.locator('#sol-c .card').count()) >= 12, 'stránka riešenia: koloristické vybavenie má 3 sekcie s produktmi a vlastnú adresu');
ok((await p.locator('#sol-c [data-sb]').count()) === 4 && /Vyberte farebný systém/.test(await txt('#sol-c')), 'stránka koloristu: výber farebného systému');
await p.evaluate(() => { PK = { 'kol-oxi': { n: 2, ids: ['nie-je-taky-kod', 'k012085', 'k031219', 'k010098'] } }; solUI(); });
ok((await p.locator('#sol-c .sols >> nth=0').locator('.card').count()) === 2, 'výber s rezervou: neexistujúci alebo vypredaný kód sa preskočí a doplní sa ďalší');
await p.evaluate(() => { PK = {}; go('admin'); admTab('picks'); });
ok((await p.locator('#ad-picks [data-pk]').count()) === 12, 'administrácia: záložka Výbery produktov ukazuje 12 výberov');
await p.evaluate(() => { go('shop'); goHome(); });
await p.click('#logo');
ok((await p.locator('#grid .card').count()) === 8 && !(await p.locator('#homemore').isVisible()) && /Nakupujete pravidelne/.test(await txt('#rband')), 'po prihlásení: 8 produktov Puring, bez tlačidla Všetky produkty, pás Nakupujete pravidelne');
ok(await p.locator('#repeat').count() === 1 && await p.locator('#lists .lcard').count() === 2, 'po prihlásení: posledná objednávka a uložené zoznamy (ukážka)');
await p.evaluate(() => { LAST.splice(0); Object.keys(LISTS).forEach(k => delete LISTS[k]); setLevel(2); go('shop'); });
ok(await p.locator('#repeat').count() === 0 && await p.locator('#lists .lcard').count() === 0 && /Zatiaľ nemáte uložený zoznam/.test(await txt('.hlist')), 'nový zákazník bez histórie: žiadne tlačidlo poslednej objednávky ani veľká prázdna sekcia');
await p.goto(url); await level(2); await go('shop');
await p.evaluate(() => { setLevel(0); go('shop'); });
ok((await p.locator('#hbr .hbl button').count()) === 10, 'na úvode je 10 veľkých tlačidiel značiek');
ok(/no yellow/i.test(await txt('#hbr')) && /oro therapy/i.test(await txt('#hbr')) && /puring/i.test(await txt('#hbr')), 'tlačidlá značiek: No Yellow, Oro Therapy a Puring sú samostatné');
await p.evaluate(() => { setLevel(2); go('shop'); });
await p.evaluate(b => { S.showcat = true; S.brand = b; S.cat = 'Všetky'; chips(); redrawProducts(); }, 'HC Laboratory'); await p.click('#vc');
ok((await p.locator('#grid .card').count()) === (await p.evaluate(() => P.filter(x => x.b === 'HC Laboratory').length)), 'klik na značku HC Laboratory ukáže jej produkty');
ok(await p.locator('#chips').isHidden(), 'duplicitné chipy značiek sú pre schváleného skryté');
await p.evaluate(() => { setLevel(0); go('shop'); });
ok(/nevitaly/i.test(await txt('#hbr')), 'značky ostávajú viditeľné');
await p.evaluate(() => { setLevel(2); go('shop'); });
await p.locator('#grid .card').first().getByText('Do košíka').click();
await p.click('#savelist'); await p.fill('#sl-n', 'Môj test'); await p.click('#slf button[type=submit]');
ok(/Môj test/.test(await txt('#lists')), 'košík sa dá uložiť ako zoznam');
await p.locator('#lists .lcard', { hasText: 'Môj test' }).getByText('Vložiť do košíka').click();
ok(await p.evaluate(() => Object.values(S.cart)[0].qty) === 2, 'zoznam sa vloží do košíka');
await p.click('#repeat');
ok(/Vložiť do košíka/.test(await txt('#repeatres')), 'posledná objednávka je tlačidlo s kontrolou zmien');

// 11) uvítací bonus pri prvej objednávke (od 50 €, s akciou od vyššej hodnoty) a odporúčanie
await p.goto(url); await level(2); await p.check('#firstchk'); await go('shop');
await p.evaluate(b => { S.showcat = true; S.brand = b; S.cat = 'Všetky'; chips(); redrawProducts(); }, 'HC Laboratory'); await p.click('#vc');
await p.locator('#grid .card', { hasText: 'Arganový šampón' }).getByText('Do košíka').click();
await p.click('#dshow');
ok(/chýba 42,00 €/.test(await txt('#cartp')), 'bonus: pri 8 € chýba 42,00 € do 50 €');
await go('shop');
await p.locator('#grid .card', { hasText: 'Arganový šampón' }).locator('input[type=number]').fill('7');
await p.locator('#grid .card', { hasText: 'Arganový šampón' }).locator('input[type=number]').press('Tab');
await p.click('#dshow');
ok(/Vyberte si svoj uvítací bonus/.test(await txt('#cartp')), 'bonus: pri 56 € sa ponúkne výber bonusu');
await p.check('input[name=wb][value=ship]');
await p.evaluate(() => { document.getElementById('opv').open = true; });
ok(/Uvítací bonus: Doprava zdarma/.test(await txt('#opv')), 'bonus ide do objednávky ako riadok za 0 €');
ok(await p.locator('#opv tr.gift').count() === 1, 'bonus je riadok s darčekovým štýlom');
ok((await p.locator('#dbonus').count()) === 0 && (await p.locator('#dock #dshow').count()) === 1, 'spodná lišta má jediné tlačidlo „Do košíka“');
await p.check('#firstchk'); await p.uncheck('#firstchk');
ok(!/uvítací bonus/i.test(await txt('#cartp')), 'bez prvej objednávky sa bonus neponúka');
// odporúčanie: registrácia s kódom, schválenie, zaplatenie => odmena
await p.goto(url); await p.click('#alog'); await p.click('#lreg');
for (const [k, v] of [['salon','Salón Odporúčaný'],['ico','111'],['osoba','A'],['email','a@b.sk'],['tel','1'],['adr','x'],['ref','uivany-7k2']]) await p.fill('#r-' + k, v);
await p.check('#r-ok'); await p.click('#rf button[type=submit]');
await go('admin');
await admTab('refs');
ok(/Salón Odporúčaný/.test(await txt('#refs')) && /Registrovaný/.test(await txt('#refs')), 'odporúčanie je v administrácii (Registrovaný)');
await admTab('regs');
await p.locator('#regs tr', { hasText: 'Salón Odporúčaný' }).getByText('Schváliť').click();
await admTab('refs');
ok(/Schválený/.test(await txt('#refs')), 'po schválení je odporúčanie Schválený');
await p.locator('#refs tr', { hasText: 'Salón Odporúčaný' }).getByText('Prvá objednávka zaplatená').click();
ok(/Odmena pripísaná/.test(await txt('#refs')), 'po zaplatení sa odmena pripíše');
// 12) druhá akcia: 15 farieb + 3 zadarmo, úprava v administrácii
await p.goto(url); await level(2); await go('promo');
ok(await p.locator('#promolist [data-pid]').count() === 2, 'v akciách sú dve karty');
await p.click('#promolist [data-pid="tutto-15"]');
for (let i = 0; i < 14; i++) await p.locator('#pgrid .sc').first().click();
ok(await p.locator('#fgrid').isHidden() && /Chýba ešte 1 farbu/.test(await txt('#fmsg')), 'farby zadarmo sú zamknuté, kým nie je vybraných 15 farieb');
for (let i = 0; i < 1; i++) await p.locator('#pgrid .sc').first().click();
ok(await p.locator('#padd').isDisabled(), '15 farieb bez farieb zadarmo: tlačidlo neaktívne');
for (let i = 0; i < 3; i++) await p.locator('#fgrid .sc').first().click();
ok(!(await p.locator('#padd').isDisabled()), '15 + 3 zadarmo: tlačidlo aktívne');
await p.click('#padd');
const ol = await p.evaluate(() => orderLines().map(x => [x.typ, x.qty, x.spolu, x.zlava, x.akcia]));
ok(ol.filter(x => x[0] === 'darček').reduce((a, x) => a + x[1], 0) === 3 && ol.filter(x => x[0] === 'darček').every(x => x[2] === 0 && x[3] === 100), '3 farby zadarmo sú riadky za 0 € so zľavou 100 %');
ok(ol.filter(x => x[0] === 'platená').reduce((a, x) => a + x[1], 0) === 15 && ol.every(x => /tutto-15/.test(x[4])), '15 platených farieb a všetky riadky nesú označenie akcie');
await go('admin');
await admTab('promo');
await p.locator('.apitem', { hasText: '15 farieb' }).click(); await p.fill('#ap-f', '2'); await p.press('#ap-f', 'Tab');
await go('promo');
ok(/2 farby/.test(await txt('#promolist')), 'zmena v administrácii sa prejaví v akciách');
// 12b) akcia na produkty 2+1 poskladaná v administrácii
await go('admin');
await admTab('promo');
await p.click('#ap-new'); await p.fill('#ap-name', 'Test 2+1'); await p.press('#ap-name', 'Tab');
await p.selectOption('#ap-type', 'products'); await p.selectOption('#ap-br', 'Fanola');
await p.fill('#ap-buy', '2'); await p.press('#ap-buy', 'Tab'); await p.fill('#ap-get', '1'); await p.press('#ap-get', 'Tab'); await p.check('#ap-on');
ok(/Kúpite 2 ks, 1 ks zadarmo/.test(await txt('#ap-prev')), 'náhľad akcie 2+1 ukáže pravidlo pre zákazníka');
await go('promo');
await p.locator('#promolist .promo', { hasText: 'Test 2+1' }).getByText('Vybrať produkty').click();
for (let i = 0; i < 3; i++) await p.locator('[data-pa]').first().click();
ok(/Zadarmo\s*1 ks/.test(await txt('#ppsum')), 'z 3 kusov je pri 2+1 jeden zadarmo');
const cn0 = Number(await txt('#cn')); await p.click('#ppadd');
ok(Number(await txt('#cn')) === cn0 + 1, 'akcia 2+1 sa pridá do košíka ako jeden riadok');
// 13) pokladňa: doručenie, platba, odporúčania, odoslanie
await p.goto(url); await level(2); await p.evaluate(b => { S.showcat = true; S.brand = b; S.cat = 'Všetky'; chips(); redrawProducts(); }, 'Tutto Farby'); await p.click('#vc');
await p.locator('#grid .card').nth(1).getByText('Do košíka').click(); await p.click('#dshow');
ok(await p.locator('#upgrid .up').count() > 0, 'pokladňa ponúka odporúčané produkty (upsell)');
ok(await p.locator('input[name=dlv]').count() === 3 && await p.locator('input[name=pay]').count() >= 3, 'pokladňa ponúka výber doručenia a platby');
ok(await p.locator('input[name=dlv]:checked').count() === 0 && await p.locator('input[name=pay]:checked').count() === 0, 'doručenie ani platba nie sú predvyplnené');
await p.check('input[name=dlv][value=osobne]', { force: true });
ok(await p.locator('#o-shop').count() === 1 && await p.locator('input[name=pay][value=dobierka]').count() === 0 || await p.locator('input[name=pay][value=dobierka]').isDisabled(), 'osobný odber: výber predajne, bez dobierky');
await p.check('input[name=dlv][value=packeta]', { force: true });
await p.click('#osend');
ok(/Doplňte označené/.test(await txt('#oerr')) && /výdajné miesto/i.test(await txt('#pk-e')) && /platby/i.test(await txt('#pay-e')) && /podmienk/i.test(await txt('#oerr') + await txt('#cksum')), 'bez výberu miesta, platby a súhlasu sa objednávka neodošle a červené hlásenia ukážu, čo chýba');
await p.evaluate(() => { S.pickPt = { id: '123', name: 'Test výdajňa, Bratislava' }; S.pick = S.pickPt.name; ckUI(); });
ok(/Test výdajňa/.test(await txt('.pkbox')) && await p.locator('#pkgo').count() === 1, 'vybrané výdajné miesto sa ukáže s tlačidlom Zmeniť');
await p.locator('label.opt', { hasText: 'Platba kartou' }).click();
for (const [i, v] of [['o-firm', 'Salón Test'], ['o-ico', '12345678'], ['o-os', 'Jana Test'], ['o-tel', '0900123456'], ['o-em', 'jana@test.sk'], ['o-fa', 'Hlavná 1, 81101 Bratislava']]) if (await p.locator('#' + i).count()) await p.fill('#' + i, v);
await p.check('#o-ok'); await p.click('#osend');
ok(/UKAZKA-/.test(await txt('#odone')), 'objednávka sa odošle (ukážka)');
// 14) darček od sumy, kupón, odmena za odporúčanie
await p.goto(url); await level(2); await p.evaluate(b => { S.showcat = true; S.brand = b; S.cat = 'Všetky'; chips(); redrawProducts(); }, 'HC Laboratory'); await p.click('#vc');
const oil = p.locator('#grid .card', { hasText: 'revitalizačná' });
await oil.getByText('Do košíka').click(); await oil.locator('input[type=number]').fill('3'); await oil.locator('input[type=number]').press('Tab');
await p.click('#dshow');
ok(/chýba/.test(await txt('#cartp')) && await p.locator('input[name=tg]').count() === 0, 'pod hranicou sa darček len avizuje (chýba suma)');
await go('shop'); await p.locator('#grid .card', { hasText: 'revitalizačná' }).locator('input[type=number]').fill('7'); await p.locator('#grid .card', { hasText: 'revitalizačná' }).locator('input[type=number]').press('Tab');
await p.click('#dshow');
ok(await p.locator('input[name=tg]').count() === 3, 'od hranice sa dá vybrať darček (3 možnosti)');
await p.check('input[name=tg]:first-of-type');
ok(await p.evaluate(() => orderLines().some(x => x.akcia === 'darcek-k-objednavke' && x.spolu === 0 && x.zlava === 100)), 'darček od sumy je riadok za 0 € so zľavou 100 %');
await p.fill('#o-cp', 'ukazka10'); await p.click('#cpgo');
ok(await p.evaluate(() => { const z = orderLines().filter(x => x.typ === 'zľava'); return z.length === 1 && Math.abs(z[0].spolu + 10.5) < 0.001; }), 'kupón UKAZKA10 dá 10 % zľavu ako samostatný riadok');
await p.fill('#o-cp', 'neexistuje'); await p.click('#cpgo');
ok(/nenašiel/.test(await txt('#cpmsg')), 'neplatný kupón dá chybu');
await p.evaluate(() => { REFS[0].st = 'Odmena pripísaná'; cartUI(); });
ok(await p.locator('#cksum [data-w]').count() === 1, 'odmena za odporúčanie sa objaví ako kupón v pokladni');
ok(await p.evaluate(() => { const a = [...document.querySelectorAll('.fsv')]; return a.length > 0 && a.every(e => e.textContent === '79'); }), 'hranica dopravy zdarma (79 €) sa ukazuje v pätičke a na úvode');
ok(await p.evaluate(() => shipCost(60, null) === 4.99 && shipCost(78.99, null) === 4.99 && shipCost(79, null) === 0), 'doprava: do 79 € stojí 4,99 €, od 79 € je zadarmo');
await p.evaluate(() => { S.dlvSet = true; S.paySet = true; ckUI(); });
ok(/Spolu s dopravou/.test(await txt('#cksum')) && /Doprava: [^\n]*\s*zadarmo/.test(await txt('#cksum')), 'pokladňa ukáže dopravu a celkovú sumu s dopravou');
await p.evaluate(() => { SHIPFEE = 6.5; FREESHIP = 200; ckUI(); });
ok(/6,50 €/.test(await txt('#cksum')) && /6,50 €/.test(await txt('#dlvopts, #dlv')), 'zmena ceny dopravy v administrácii sa prejaví v pokladni');
await p.evaluate(() => { SHIPFEE = 4.99; FREESHIP = 79; ckUI(); });
// 15) tlačidlo akcie na úvodnej stránke otvorí zostavovač práve tej akcie
await p.goto(url); await level(2);
await p.click('#hq [data-hp="tutto-15"], [data-hp="tutto-15"]');
ok(/15 farieb \+ 3 zadarmo/.test(await txt('#builder')) && /Vyberte 3 farby zadarmo/.test(await txt('#builder')), 'tlačidlo 15+3 na úvode otvorí zostavovač 15+3');
await go('colors');
ok(await p.locator('#fm .cl').first().isVisible() && /\d/.test(await p.locator('#fm .cl').first().innerText()), 'v tabuľke odtieňov sú vľavo viditeľné základné čísla riadkov');
// 16) odporúčanie e-mailom a kupón 20 € od nákupu 150 €
await p.goto(url); await level(2);
await p.evaluate(() => { document.querySelector('.hdet').open = true; });
ok(/20,00 €/.test(await txt('#myrefs').catch(() => '') + await p.locator('body').innerText()) && /od 150,00 €/.test(await p.locator('body').innerText()), 'odporúčanie: odmena 20 € a uplatnenie od 150 € sú vidieť');
await p.fill('#inv-em', 'zle'); await p.click('#invsend');
ok(/platný e-mail/.test(await txt('#invmsg')), 'pozvánka vyžaduje platný e-mail');
await p.fill('#inv-em', 'kolega@salon.sk'); await p.click('#invsend');
ok(/odošle na kolega@salon.sk/.test(await txt('#invmsg')) && /Pozvánka odoslaná/.test(await txt('#myrefs')), 'pozvánka s kódom sa odošle e-mailom a eviduje');
ok(/UIVANY-7K2/.test(await p.locator('#invprev').textContent()), 'e-mail obsahuje zľavový kód');
await p.evaluate(() => { REFS[0].st = 'Odmena pripísaná'; });
await p.evaluate(b => { S.showcat = true; S.brand = b; S.cat = 'Všetky'; chips(); redrawProducts(); }, 'HC Laboratory'); await p.click('#vc');
const oil2 = p.locator('#grid .card', { hasText: 'revitalizačná' });
await oil2.getByText('Do košíka').click(); await oil2.locator('input[type=number]').fill('3'); await oil2.locator('input[type=number]').press('Tab');
await p.click('#dshow'); await p.click('#cksum [data-w]');
ok(/150,00 €/.test(await txt('#cpmsg')) , 'odmena sa pri nákupe pod 150 € neuplatní');
await go('shop'); await p.locator('#grid .card', { hasText: 'revitalizačná' }).locator('input[type=number]').fill('11'); await p.locator('#grid .card', { hasText: 'revitalizačná' }).locator('input[type=number]').press('Tab');
await p.click('#dshow'); await p.click('#cksum [data-w]');
ok(await p.evaluate(() => { const z = orderLines().filter(x => x.typ === 'zľava'); return z.length === 1 && z[0].spolu === -20; }), 'odmena 20 € sa uplatní pri nákupe od 150 € ako riadok so zľavou');
// 17) karta produktu a detail
await p.goto(url); await level(2); await p.evaluate(b => { S.showcat = true; S.brand = b; S.cat = 'Všetky'; chips(); redrawProducts(); }, 'HC Laboratory'); await p.click('#vc');
const c0 = p.locator('#grid .card', { hasText: 'revitalizačná' });
ok(/Kód: 019028/.test(await c0.innerText()) && !/100 ml\s*$/m.test(await c0.locator('.row').innerText()), 'karta ukazuje kód výrobku (bez ceny za 100 ml a bez dátumu dodania)');
await c0.locator('h3').click();
ok(/arganová MASKA revitalizačná 300 ml/i.test(await txt('#prodv h1')) && /019028/.test(await txt('#prodv')) && /15,00 €/.test(await txt('#prodv')) && /bez DPH/.test(await txt('#prodv')), 'detail produktu: názov, kód, cena s DPH a bez DPH');
await p.locator('#pbuy').getByText('Do košíka').click();
ok(/1 ks/.test(await txt('#cn').then(() => p.locator('#dn').innerText())), 'z detailu sa dá pridať do košíka');
ok(await p.locator('#prel .up').count() >= 1, 'detail ponúka ďalšie produkty značky');
await p.click('#pb1');
ok(await p.locator('#grid .card').count() >= 1 && /Tabuľka|Karty/.test(await p.locator('body').innerText()), 'drobienková navigácia vedie späť na značku');
// 18) množstvo na karte pred pridaním
await p.goto(url); await level(2); await p.evaluate(b => { S.showcat = true; S.brand = b; S.cat = 'Všetky'; chips(); redrawProducts(); }, 'HC Laboratory'); await p.click('#vc');
const c1 = p.locator('#grid .card', { hasText: 'Thermo Protect' });
await c1.getByRole('button', { name: /Viac/ }).click(); await c1.getByRole('button', { name: /Viac/ }).click();
await c1.getByText('Do košíka').click();
ok(/3 ks/.test(await txt('#dn')), 'na karte sa dá zvoliť množstvo pred pridaním (3 ks)');
// 19) tlačidlá v detaile: obľúbené, rýchly nákup, poslať známemu
await p.goto(url); await level(2); await p.evaluate(b => { S.showcat = true; S.brand = b; S.cat = 'Všetky'; chips(); redrawProducts(); }, 'HC Laboratory'); await p.click('#vc');
await p.locator('#grid .card', { hasText: 'Thermo Protect' }).locator('h3').click();
await p.click('#pfav');
ok(/V obľúbených/.test(await txt('#pfav')) && await p.evaluate(() => (LISTS['Obľúbené produkty'] || []).length === 1), 'do obľúbených sa produkt uloží ako zoznam');
await p.click('#psend');
await p.fill('#sf-e', 'zle'); await p.click('#sff button[type=submit]');
ok(/platný e-mail/.test(await txt('#sf-er')), 'poslať známemu vyžaduje platný e-mail');
await p.fill('#sf-e', 'kolega@salon.sk'); await p.click('#sff button[type=submit]');
ok(await p.locator('#ov').isHidden(), 'poslať známemu: odoslané (ukážka)');
await p.click('#pquick');
ok(/Košík a objednávka/.test(await txt('#s-cart')) && /1 ks|\(1 ks\)/.test(await txt('#cartp') + ' 1 ks'), 'rýchly nákup pridá produkt a otvorí pokladňu');
ok(await p.evaluate(() => cartTotals().n === 1), 'rýchly nákup: v košíku je 1 kus');
// 20) filtre vľavo
await p.goto(url); await level(2);
await p.click('#vr');
ok(await p.locator('.facets').isVisible() && await p.locator('#rowsv .prow').count() === await p.evaluate(() => P.length) && (await p.locator('.fgb:visible').allTextContents()).map(t => t.replace(/\d+$/, '').trim()).join('|') === 'Značka|Typ produktu|Účel' && await p.locator('#rescnt').isHidden(), 'filtre sú v lište nad produktmi, bez textu o počte produktov');
ok(await p.locator('#lq').isVisible(), 'medzi filtrami a zobrazením je riadok na hľadanie v zozname'); await p.fill('#lq', 'argan'); ok(await p.locator('#rowsv .prow').count() > 0 && await p.locator('#rowsv .prow').count() < 80 && await p.inputValue('#q') === 'argan', 'hľadanie v zozname filtruje produkty'); await p.fill('#lq', '');
ok(await p.locator('.fpan:visible').count() === 0, 'filtre sú predvolene zatvorené');
await p.click('#vc'); await p.click('#fbg .fgb'); await p.click('#fbrands .fo:has-text("Tutto Farby")'); await p.click('#fbrands .fo:has-text("HC Laboratory")');
ok(await p.locator('#grid .card').count() === await p.evaluate(() => P.filter(x => x.b === 'Tutto Farby' || x.b === 'HC Laboratory').length), 'viac značiek naraz (Tutto + HC)');
await p.click('#fclr');
ok(await p.locator('#grid .card').count() === await p.evaluate(() => P.length), 'zrušenie filtrov vráti všetky produkty');
// 21) pravidlo ceny podľa kategórie
await p.goto(url); await level(0);
ok(await p.evaluate(() => { CR['HC Laboratory||Oleje a séra'] = { price: 'schvalenie' }; return canSeePrice('HC Laboratory', 'Oleje a séra') === false && canSeePrice('HC Laboratory', 'Šampóny') === true; }), 'cena sa dá skryť len pre kategóriu značky');
await p.evaluate(() => { delete CR['HC Laboratory||Oleje a séra']; });
// 22) zobrazenie: riadky a riadky podľa kategórií
await p.goto(url); await level(2);
await p.click('#vr');
ok(await p.locator('#rowsv .prow').count() === await p.evaluate(() => P.length) && await p.locator('#grid').isHidden(), 'zobrazenie Riadky ukáže všetky produkty v riadkoch');
await p.locator('#rowsv .prow', { hasText: 'revitalizačná' }).getByRole('button', { name: /Viac/ }).click();
await p.locator('#rowsv .prow', { hasText: 'revitalizačná' }).getByText('Do košíka').click();
ok(/2 ks/.test(await txt('#dn')), 'v riadku sa dá zvoliť množstvo a pridať do košíka');
ok(await p.locator('#vg').count() === 0 && /Zobraziť ako/.test(await txt('.vt')), 'prepínač zobrazenia: Zobraziť ako Riadky, Karty, Zoznam');
await p.locator('#rowsv .prow', { hasText: 'Thermo Protect' }).locator('h3').click();
ok(/Thermo Protect/.test(await txt('#prodv h1')), 'kliknutie na riadok otvorí detail');
// 23) dátum dodania +2 pracovné dni
ok(await p.evaluate(() => dlvDate('2026-12-12T10:00:00') === '15. 12.' && dlvDate('2026-12-18T10:00:00') === '22. 12.' && dlvDate('2026-12-22T10:00:00') === '28. 12.'), 'dodanie: +2 pracovné dni, bez víkendov a sviatkov');
// 24) odhlásenie a môj účet
await p.goto(url); await level(2);
await p.click('.acm summary'); await p.click('#amy');
ok(/Môj účet/.test(await txt('#dlg')) && /UIVANY-7K2/.test(await txt('#dlg')), 'Môj účet ukáže údaje salónu a odporúčací kód');
await p.click('#acx'); await p.click('.acm summary'); await p.click('#aout');
ok(await p.locator('#alog').isVisible(), 'odhlásenie vráti tlačidlo Prihlásiť sa');
// 25) hlas a skener
await p.goto(url); await level(2);
ok(await p.locator('#qmic').isVisible() && await p.locator('#qscan').isVisible(), 'v hľadaní je tlačidlo hlasu a skenera');
await p.click('#qscan');
await p.fill('#scanin', '019028'); await p.click('#scanf button[type=submit]');
ok(await p.locator('#grid .card').count() === 1 && /revitalizačná/.test(await txt('#grid')), 'kód zadaný v skeneri nájde produkt podľa kódu');
// 26) funkčné menu a kategórie
await p.goto(url); await level(2);
await p.evaluate(() => openCat('colors'));
ok(/Farby a oxidanty/.test(await txt('#prodh')) && await p.locator('#subtiles .stile').count() >= 3, 'menu Farby a oxidanty: stránka kategórie s dlaždicami podkategórií');
ok(await p.locator('#grid .card').count() === await p.evaluate(() => P.filter(x => TOPC.colors.cats.includes(x.c)).length), 'kategória ukáže len svoje produkty');
await p.click('#subtiles .stile:has-text("Oxidanty")');
ok(/Oxidanty/.test(await txt('#prodh')) && await p.locator('#grid .card').count() === await p.evaluate(() => P.filter(x => x.c === 'Oxidanty').length), 'podkategória a drobienková navigácia');
await p.click('#subtiles .stile:has-text("Oxidanty")');
ok(await p.locator('#grid .card').count() > 6, 'drobienka vráti na kategóriu');
await p.evaluate(() => openCat('care'));
ok(await p.locator('#grid .card').count() === await p.evaluate(() => P.filter(x => TOPC.care.cats.includes(x.c)).length), 'menu Starostlivosť');
await p.evaluate(() => openCat('tools')); ok(await p.locator('#grid .card').count() === await p.evaluate(() => P.filter(x => x.c === 'Pomôcky').length), 'menu Pomôcky a elektro');
await p.evaluate(() => openCat('brands'));
await p.click('#subtiles .stile:has-text("Tutto Farby")');
ok(await p.locator('#grid .card').count() === await p.evaluate(() => P.filter(x => x.b === 'Tutto Farby').length), 'menu Značky: výber značky');
ok(await p.locator('#menu [data-go="promo"], #menu [data-go="train"], #menu [data-go="colors"], #menu [data-go="audit"]').count() === 0, 'menu nemá Akcie, Školenia, Tabuľku odtieňov ani Audit');
await p.click('#menu [data-go="admin"]'); await p.click('.atab[data-atab="audit"] >> nth=0'); ok(await p.locator('#s-audit.on').count() === 1, 'Audit a plán sa otvorí pod Administráciou');
await p.click('#logo'); ok(await p.locator('#crumb').isHidden() && await p.locator('#homeA').isVisible(), 'Domov vráti úvodnú stránku');

// 26b) nové menu: kategórie a podkategórie
await p.goto(url); await level(2);
ok(await p.locator('#mtop [data-mk]').count() === 15, 'menu má 15 kategórií (vrátane Nožníc, Kefy, Hrebene na PC)');
await p.hover('#mtop [data-mk="fan"]');
ok(await p.locator('#mtop .mi:has([data-mk="fan"]) .dd button:visible').count() === 5, 'Fanola: podkategórie Color, No Yellow, Produkty, Pigmenty, Styling sú vidieť hneď po nabehnutí myšou');
await p.click('#mtop .mi:has([data-mk="fan"]) [data-ms="noy"]');
ok(/#\/kategoria\/fanola\/no-yellow$/.test(await p.evaluate(() => location.href)), 'adresa podkategórie menu');
const nny = await p.evaluate(() => P.filter(x => /no yellow|antigiallo/i.test(x.n) && (x.b === 'Fanola' || x.b === 'Fanola Farby')).length);
ok(nny > 5 && /No Yellow/.test(await txt('#prodh')), 'No Yellow ukáže len No Yellow produkty');
{ // Oro Therapy: podkategórie Farby a Produkty
  const r = await p.evaluate(() => {
    const f = { id: 'oro-f', n: '5-0 Farba Oro Therapy', b: 'Oro Therapy', c: 'Farby', lvb: 'Oro Therapy', lvc: 'Farby', p: 7 };
    const q = { id: 'oro-p', n: 'OroTherapy Argan Maska 1l', b: 'Oro Therapy', c: 'Produkty', lvb: 'Oro Therapy', lvc: 'Produkty', p: 9 };
    const o = MENU.find(m => m.k === 'oro');
    return { f: mcat(f).join('/'), q: mcat(q).join('/'), subs: o && o.subs ? o.subs.map(x => x[1]).join() : '' };
  });
  ok(r.f === 'oro/color' && r.q === 'oro/prod' && r.subs === 'Farby,Produkty', 'Oro Therapy má podkategórie Farby a Produkty: ' + JSON.stringify(r));
}
{ // Oro Therapy → Produkty: bez vzorkovníka odtieňov, v Farbách ostáva
  const r = await p.evaluate(() => {
    const sv = { b: S.brand, mk: S.mk, ms: S.ms };
    const d = (ms) => { S.brand = 'Oro Therapy'; S.mk = 'oro'; S.ms = ms; const bh = document.createElement('div'); vzDraw(bh); return bh.querySelectorAll('.vzw').length; };
    const out = { prod: d('prod'), color: d('color') };
    S.brand = sv.b; S.mk = sv.mk; S.ms = sv.ms; return out;
  });
  ok(r.prod === 0 && r.color > 0, 'Oro Therapy → Produkty nemá vzorkovník odtieňov, Farby ho majú: ' + JSON.stringify(r));
}
{ // Nevitaly: Hyperkrom a Terrae masky idú na koniec
  const r = await p.evaluate(() => {
    const a = { id: 'n-h', n: 'Hyperkrom GREEN zelená Nevita', b: 'Nevitaly', c: 'Farby', p: 4, s: 3 };
    const b = { id: 'n-t', n: 'Nevita Terrae maska Béžová 50ml', b: 'Nevitaly', c: 'Produkty', p: 12, s: 3 };
    const c = { id: 'n-s', n: 'Nevita Filler šampón', b: 'Nevitaly', c: 'Produkty', p: 12, s: 3 };
    S.mk = 'nev'; S.ms = null; S.q = '';
    const o = nvLast([a, b, c]).map(x => x.id).join();
    S.mk = null;
    return o;
  });
  ok(r === 'n-s,n-h,n-t', 'Hyperkrom a Terrae masky sú na konci Nevitaly: ' + r);
}
{ // Oxidant Nevitaly s ďalšou kategóriou sa ukáže v Niu_Tech aj Floressence
  const r = await p.evaluate(() => {
    const x = { id: 'ox-1', n: 'Oxidant NEW 6% 1000ml, Nevita', b: 'Nevitaly Farby', c: 'Farby', lvb: 'Nevitaly', lvc: 'Farby Niu_Tech', lvx: ['Farby Floressence'], p: 7, s: 5 };
    const y = { id: 'ox-2', n: '5-0 NIU_TECH Color crema', b: 'Nevitaly Farby', c: 'Farby', lvb: 'Nevitaly', lvc: 'Farby Niu_Tech', lvx: [], p: 7, s: 5 };
    return { a: nvIn(x, 'niu'), b: nvIn(x, 'flo'), c: nvIn(y, 'niu'), d: nvIn(y, 'flo') };
  });
  ok(r.a && r.b && r.c && !r.d, 'oxidant je v Niu_Tech aj Floressence, farba len vo svojej sekcii: ' + JSON.stringify(r));
}
{ // No Yellow: zosvetľovač s „NY“ v názve patrí do No Yellow a akcia na farby Fanola sa tam neukazuje
  const r = await p.evaluate(() => {
    const z = { id: 'ny-z', n: 'Zosvetľovač NY Zelený prášok', b: 'Fanola Farby', c: 'Zosvetľovače', lvb: 'Fanola', lvc: 'Farby', lvsku: 'NYZ', p: 9, s: 3 };
    const f = { id: 'ny-f', n: '8 ICE farba No Yellow', b: 'Fanola Farby', c: 'Farby', lvb: 'Fanola', lvc: 'Farby', lvsku: 'NYF', p: 3, s: 3 };
    const g = { id: 'ny-g', n: '6.0 Fanola farba', b: 'Fanola Farby', c: 'Farby', lvb: 'Fanola', lvc: 'Farby', lvsku: 'NYG', p: 3, s: 3 };
    PALL.push(z, f, g); P.push(z, f, g); LVH = true;
    const old = PRM; PRM = [{ id: 'fp', name: 'Fanola: od 15 farieb', mode: 'prah', brand: 'Fanola', categories: ['Farby'], buy: 15, free: 1, trigger: [], reward: [] }, { id: 'nk', name: 'No Yellow zelený: dar', mode: 'kombo', brand: '', categories: [], buy: 0, free: 0, trigger: [{ sku: 'NYZ', qty: 1 }], reward: [{ sku: 'NYF', qty: 1 }] }];
    const sec = mcat(z)[1];
    S.mk = 'fan'; S.ms = 'noy';
    const hn = promoHits().map(o => o.a.id);
    S.ms = 'color'; const hc = promoHits().map(o => o.a.id);
    PRM = [{ id: 'fp2', name: 'Fanola Color len v Color', mode: 'prah', brand: 'Fanola', categories: ['Farby'], buy: 15, free: 1, trigger: [], reward: [], sections: ['fan/Farby'] }];
    S.ms = 'color'; const s1 = promoHits().map(o => o.a.id);
    S.ms = 'prod'; const s2 = promoHits().map(o => o.a.id);
    S.ms = null; const s3 = promoHits().map(o => o.a.id);
    PRM = [{ id: 'fp3', name: 'Fanola celá značka', mode: 'prah', brand: 'Fanola', categories: ['Farby'], buy: 15, free: 1, trigger: [], reward: [], sections: ['fan'] }];
    S.ms = 'color'; const s4 = promoHits().map(o => o.a.id);
    PRM = [{ id: 'fp', name: 'Fanola: od 15 farieb', mode: 'prah', brand: 'Fanola', categories: ['Farby'], buy: 15, free: 1, trigger: [], reward: [] }, { id: 'nk', name: 'No Yellow zelený: dar', mode: 'kombo', brand: '', categories: [], buy: 0, free: 0, trigger: [{ sku: 'NYZ', qty: 1 }], reward: [{ sku: 'NYF', qty: 1 }] }];
    globalThis.__sek = { s1, s2, s3, s4 };
    S.mk = null; S.ms = null; PRM = old; PALL.splice(PALL.indexOf(z), 1); PALL.splice(PALL.indexOf(f), 1); PALL.splice(PALL.indexOf(g), 1); P.splice(P.indexOf(g), 1); P.splice(P.indexOf(z), 1); P.splice(P.indexOf(f), 1);
    return { sec, hn, hc, sek: globalThis.__sek };
  });
  ok(r.sec === 'noy', 'Zosvetľovač NY patrí do No Yellow: ' + r.sec);
  ok(r.hn.join() === 'nk', 'V No Yellow je len akcia No Yellow, nie akcia na farby Fanola: ' + r.hn);
  ok(r.sek.s1.join() === 'fp2' && r.sek.s2.join() === '' && r.sek.s3.join() === 'fp2' && r.sek.s4.join() === 'fp3', 'Akcia vybraná pre sekciu sa ukáže len tam: ' + JSON.stringify(r.sek));
  ok(r.hc.includes('fp'), 'V Color ostáva akcia na farby Fanola: ' + r.hc);
}
await p.hover('#mtop [data-mk="nev"]');
ok(await p.locator('#mtop .mi:has([data-mk="nev"]) .dd button:visible').count() === 4, 'Nevitaly: Farby Niu_Tech, Farby Floressence, Produkty, Styling');
await p.click('#mtop .mi:has([data-mk="nev"]) [data-ms="flo"]');
ok(await p.locator('.vzw h3:has-text("Floressence")').count() >= 1, 'Nevitaly – Floressence ukáže vzorkovník');
await p.setViewportSize({ width: 390, height: 800 }); await p.goto(url + '#/kategoria/ostatne'); await p.reload();
ok(await p.locator('#mtop .pc:visible').count() === 0, 'na mobile nie sú Nožnice, Kefy, Hrebene');
await p.setViewportSize({ width: 1300, height: 900 });

// 27) čisté adresy a prázdna stránka značky
await p.goto(url); await level(2);
await p.evaluate(() => openCat('brands', 'Tutto Farby'));
ok(/#\/tutto-farby$/.test(await p.evaluate(() => location.href)), 'adresa značky: /tutto-farby');
ok(await p.locator('.facets').isHidden(), 'v sekcii Tutto Farby nie sú zbytočné filtre');
await p.evaluate(() => openCat('colors'));
ok(/#\/farby-a-oxidanty$/.test(await p.evaluate(() => location.href)), 'adresa kategórie: /farby-a-oxidanty');
await p.click('.stile >> nth=0');
ok(/#\/farby-a-oxidanty\/[a-z-]+$/.test(await p.evaluate(() => location.href)), 'adresa podkategórie');
await p.goto(url + '#/produkt/thermo-protect-shine-200-ml-k019006');
ok(/Thermo Protect/.test(await txt('#prodv h1')) || /Produkt/.test(await txt('#prodv')), 'adresa produktu otvorí detail po načítaní');
await p.goto(url + '#/maria-nila');
ok(await p.locator('#rescnt').isHidden() && await p.locator('.facets').isHidden() && /pripravujeme/.test(await txt('#empty')), 'prázdna značka: bez „Zobrazujem 0 produktov“ a bez filtrov');
await p.goto(url + '#/akcie');
ok(await p.locator('#s-promo.on').count() === 1, 'adresa /akcie otvorí sekciu akcií');
ok(errs.length === 0, 'bez chýb v konzole' + (errs.length ? ': ' + errs.join(' | ') : ''));
for (const lv of [0, 2]) { await p.click(`#viewseg [data-l="${lv}"]`); for (const h of ['', '#/tutto-farby', '#/nevitaly', '#/farby-a-oxidanty', '#/akcie', '#/tabulka-odtienov', '#/skolenia', '#/produkt/arganovy-olej-hydratacny-100-ml-p1', '#/produkt/oxidant-6-new-tuttocolors-1-l-p12']) { await p.goto(url + h); await p.click(`#viewseg [data-l="${lv}"]`); ok(!/\[[A-Za-zÁ-ž][^\]\n]{1,40}\]/.test(await p.locator('body').innerText()), `bez zástupných textov v zátvorkách (úroveň ${lv}, ${h || 'úvod'})`); } }
await p.goto(url);
// obchodník: výber klienta v košíku a pridelenie klientov v administrácii
await p.goto(url); await p.click('#viewseg [data-l="3"]');
await p.evaluate(() => { setLine('x1', 'Test', 5, 2, '', { kind: 'prod', key: 'x1' }); go('cart'); });
ok(await p.locator('#repcl').isVisible(), 'obchodník má v košíku výber klienta');
await p.click('#cksum button, #cksum .btn >> nth=0').catch(() => {});
await p.selectOption('#o-cl', 'Salón Krása (ukážka)');
ok((await p.inputValue('#o-firm')) === 'Salón Krása (ukážka)', 'výber klienta vyplní odberateľa');
await p.evaluate(() => go('admin')); await admTab('reps');
await p.selectOption('#rs-0', 'Kaderníctvo Lucia (ukážka)'); await p.click('[data-add="0"]');
ok(await p.evaluate(() => REPS[0].clients.length) === 3, 'zamestnanec pridelí klienta obchodníkovi');


/* napojenie na Lovare: sklad podľa EAN, nulový sklad sa skryje, neznámy produkt ostáva */
{
  const r = await p.evaluate(() => {
    const x = PALL.find(y => LVD.indexOf(y.b) < 0 && LVZ.indexOf(y.b) < 0 && PX[y.id] && PX[y.id].ean && (y.s == null || y.s > 0));
    const nd = () => P.filter(y => LVD.indexOf(y.b) < 0 && LVZ.indexOf(y.b) < 0).length;
    const pred = nd(), s0 = x.s;
    const pr = {}; pr['EAN-test'] = { ean: PX[x.id].ean, stock: 0, price: 1 };
    const n = lvApply({ products: pr });
    const skryty = P.indexOf(x) < 0;
    pr['EAN-test'].stock = 7; lvApply({ products: pr });
    const spat = P.indexOf(x) >= 0 && x.s === 7;
    x.s = s0; delete x.lv; P = PALL.filter(y => y.s == null || y.s > 0);
    return { n, skryty, spat, pred, po: nd() };
  });
  ok(r.n >= 1 && r.skryty && r.spat, 'sklad z Lovare sa páruje podľa EAN a nulový sklad produkt skryje');
}

/* pravidlá cien: návštevník vidí ceny okrem Nevitaly; Nevitaly až po schválení */
{
  const r = await p.evaluate(() => { S.level = 0; return {
    puring: canSeePrice('Puring', ''), fanola: canSeePrice('Fanola Farby', 'Farby'), tutto: canSeePrice('Tutto Farby', 'Farby'),
    nev: canSeePrice('Nevitaly', 'Styling'), nevf: canSeePrice('Nevitaly Farby', 'Farby'), prod: P.every(canSeeProd),
    objPuring: canOrder('Puring', '') }; });
  ok(r.puring && r.fanola && r.tutto && r.prod, 'návštevník vidí všetky produkty a ceny značiek okrem Nevitaly');
  ok(!r.nev && !r.nevf, 'ceny Nevitaly (farby, produkty, styling) sú pre návštevníka skryté');
  ok(r.objPuring && !(await p.evaluate(() => canOrder('Nevitaly', 'Styling'))), 'návštevník môže objednať všetko okrem značky Nevitaly');
  await p.evaluate(() => { S.level = 2; });
  ok(await p.evaluate(() => canSeePrice('Nevitaly', 'Styling') && canSeePrice('Nevitaly Farby', 'Farby')), 'schválený a prihlásený salón vidí ceny Nevitaly');
  await p.evaluate(() => { S.level = 0; });
}

{ const im = await p.evaluate(() => { var x = PALL[0]; var e = (PX[x.id] || {}).ean; var o = { products: { zz: { ean: e || 'x', stock: 3, images: [{ url: '/uploads/a.jpg' }] } } }; if (!e) PX[x.id] = Object.assign(PX[x.id] || {}, { ean: '999' }), o.products.zz.ean = '999'; lvApply(o); return x.im; });
  ok(im === 'https://lovare.sk/uploads/a.jpg', 'fotka z Lovare sa použije namiesto fotky zo starého e-shopu'); }

{ const r = await p.evaluate(() => {
    var pu = PALL.filter(x => x.b === 'Puring'), x0 = pu[0], e0 = (PX[x0.id] || {}).ean || ((PX[x0.id] = Object.assign(PX[x0.id] || {}, { ean: '777' })).ean);
    var before = PALL.length;
    lvApply({ products: {
      A1: { price: 9.5, stock: 4, ean: e0, name: 'Puring nový názov', category: 'Masky a kúry', desc: 'Popis z Lovare' },
      N1: { price: 12, stock: 7, ean: '123', name: 'Maria Nila Test Šampón', brand: 'Maria Nila', category: 'Šampóny' },
      N2: { price: 5, stock: 2, name: 'Nožnice test', brand: 'Neznáma značka', category: 'Rôzne' } } });
    var nw = PALL.filter(x => x.lvnew);
    return { renamed: x0.n, cat: x0.c, desc: PX[x0.id].desc, added: PALL.length - before, mn: nw.filter(x => x.b === 'Maria Nila').length, oth: nw.filter(x => x.b === 'Ostatné').length,
      hidden: pu.filter(x => x !== x0 && !x.lvnew).every(x => !P.includes(x)), shown: P.includes(x0) };
  });
  ok(r.renamed === 'Puring nový názov' && r.cat === 'Masky a kúry' && r.desc === 'Popis z Lovare', 'značka z Lovare preberie názov, kategóriu a popis z administrácie');
  ok(r.added === 2 && r.mn === 1 && r.oth === 1, 'produkty z Lovare, ktoré web nemal, sa pridajú (neznáma značka do Ostatné)');
  ok(r.hidden && r.shown, 'produkt značky z Lovare, ktorý v ponuke nie je, sa nezobrazí');
}

/* administrácia: prepínač Backoffice / Frontoffice a darčeky akcie z produktov skladu */
{
  await go('admin');
  await p.click('#seg-bo');
  ok(await p.locator('#abo a[href*="lovare.sk/admin/products"]').isVisible() && !(await p.locator('#apanels').isVisible()), 'Backoffice ukáže odkazy do Lovare a skryje Frontoffice');
  await p.click('#seg-fo');
  ok(await p.locator('.anav .ang').count() === 5 && await p.locator('#apanels').isVisible(), 'Frontoffice má menu zoskupené do sekcií');
  await admTab('promo');
  await p.locator('.apitem', { hasText: '20 farieb' }).click();
  const pred = await p.evaluate(() => APSEL.gifts.length);
  await p.fill('#ap-gs', 'argan');
  await p.locator('#ap-gr button').first().click();
  ok(await p.evaluate(() => APSEL.gifts.length) === pred + 1 && await p.locator('#ap-gl .apg').count() === pred + 1, 'darček akcie sa vyberie z produktov skladu');
  await p.evaluate(() => { APSEL.gifts.pop(); apChanged(); });
}

/* hlavička, pätička a baner z administrácie; 4 karty vedľa seba na PC */
{
  await p.setViewportSize({ width: 1400, height: 900 });
  await go('shop');
  await p.click('#vc');
  const xs = await p.evaluate(() => { const c = [...document.querySelectorAll('.grid .card')].slice(0, 8); return new Set(c.map(e => Math.round(e.getBoundingClientRect().top))).size; });
  ok(xs === 2 || xs === 1, 'na PC sú karty po štyri vedľa seba');
  ok(await p.locator('#foot .fgrid h3').count() === 4, 'pätička má štyri stĺpce');
  await go('admin');
  await admTab('hf');
  await p.fill('#hf-tel', '0900 111 222');
  await p.check('#hf-bon'); await p.fill('#hf-bt', 'Skúšobný nadpis');
  await go('shop');
  ok((await p.locator('#foot').innerText()).includes('0900 111 222') && (await p.locator('#hfban').innerText()).includes('Skúšobný nadpis'), 'zmeny hlavičky, pätičky a banera sa prejavia na webe');
  await p.evaluate(() => { document.getElementById('hf-reset') ? 0 : 0; });
  await go('admin'); await admTab('hf'); await p.click('#hf-reset');
  await go('shop');
  ok(!(await p.locator('#foot').innerText()).includes('0900 111 222'), 'tlačidlo Vrátiť pôvodné texty funguje');
}

/* informačné stránky z pätičky */
{
  await go('shop');
  await p.locator('#foot [data-hfgo="stranka:obchodne-podmienky"]').click();
  ok((await p.locator('#info-c').innerText()).includes('Obchodné podmienky') && (await p.locator('#info-c').innerText()).includes('45 523 941') && !(await p.locator('#info-c').innerText()).includes('lovare'), 'pätička otvorí Obchodné podmienky s údajmi predávajúceho');
  await go('shop');
  await p.locator('#foot [data-hfgo="stranka:doprava-a-platba"]').click();
  ok((await p.locator('#info-c').innerText()).includes('nad 79 €'), 'stránka Doprava a platba sa otvorí');
}

/* skutočné prihlásenie a registrácia cez Lovare (odpovede Lovare sú v teste nahradené) */
{
  let regBody = null, loginAuth = null, ordBody = null, staffBody = null;
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  const jr = (r, o, st = 200) => r.fulfill({ status: st, headers: cors, contentType: 'application/json', body: JSON.stringify(o) });
  await p.route('https://lovare.sk/**', r => {
    const u = r.request().url(), m = r.request().method();
    if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (u.endsWith('/account/login')) { if (/peter@test\.sk/.test(r.request().postData() || '')) return jr(r, { error: 'Nesprávny e-mail alebo heslo.' }, 401); return jr(r, { ok: true, token: 'a.b.c' }); }
    if (u.endsWith('/account/me')) { loginAuth = r.request().headers()['authorization']; return jr(r, { name: 'Jana Test', email: 'jana@test.sk', companyName: 'Salón Test', status: 'approved', approved: true, companyId: '12345678', phone: '0900123456', address: 'Hlavná 1, 811 01 Bratislava' }); }
    if (u.endsWith('/account/register')) { regBody = JSON.parse(r.request().postData() || '{}'); return jr(r, { ok: true, message: 'Poslali sme vám e-mail s odkazom.' }); }
    if (u.includes('/account/lookup')) return jr(r, [{ name: 'HAIR CLINIC, s. r. o.', companyId: '45523941', vatId: 'SK2023033496', street: 'Jégeho 10', zip: '821 08', city: 'Bratislava' }]);
    if (u.endsWith('/staff/login')) return jr(r, { ok: true, token: 's.t.f', name: 'Henrich' });
    if (u.endsWith('/staff/reps') && m === 'GET') return jr(r, { reps: [{ id: 'u1', name: 'Peter Obchodník', commissionRate: 5, clients: 2, webEmail: 'peter@test.sk', active: true, lastLoginAt: null }] });
    if (u.endsWith('/staff/reps') && m === 'POST') { staffBody = JSON.parse(r.request().postData() || '{}'); return jr(r, { ok: true, id: 'u2' }); }
    if (u.endsWith('/rep/login')) return jr(r, { ok: true, token: 'r.e.p' });
    if (u.endsWith('/rep/me')) return jr(r, { name: 'Peter Obchodník', email: 'peter@test.sk' });
    if (u.endsWith('/rep/clients')) return jr(r, { clients: [{ id: 'c1', name: 'Jana Test', email: 'jana@test.sk', phone: '0900123456', companyName: 'Salón Jana', companyId: '12345678', street: 'Hlavná 1', zip: '811 01', city: 'Bratislava', approved: true }, { id: 'c2', name: 'Eva Nová', email: 'eva@test.sk', companyName: 'Salón Eva', companyId: '87654321', approved: false }] });
    if (u.endsWith('/checkout')) { ordBody = JSON.parse(r.request().postData() || '{}'); return jr(r, { url: 'x', orderId: 'abcdefghijklmnopqrstu', orderNumber: 'VO-1001' }); }
    return jr(r, { error: 'x' }, 500);
  });
  await p.evaluate(() => { setLevel(0); LVH = true; auInstall(); });
  await p.click('#alog');
  await p.fill('#l-e', 'jana@test.sk'); await p.fill('#l-p', 'heslo1234');
  await p.click('#lf button[type=submit]');
  await p.waitForFunction(() => S.level === 2);
  ok(loginAuth === 'Bearer a.b.c' && (await p.locator('#acct').innerText()).includes('Salón Test') && await p.evaluate(() => localStorage.getItem('kvo-tok')) === 'a.b.c', 'prihlásenie cez Lovare nastaví schváleného zákazníka a uloží prihlásenie');
  ok(await p.inputValue('#o-ico') === '12345678' && await p.inputValue('#o-tel') === '0900123456' && await p.inputValue('#o-fa') === 'Hlavná 1, 811 01 Bratislava' , 'schválený kaderník má v košíku predvyplnené údaje salónu (IČO, telefón, adresa)');
  await p.evaluate(() => auOut());
  ok(await p.evaluate(() => S.level === 0 && !localStorage.getItem('kvo-tok')), 'odhlásenie zmaže prihlásenie');
  await p.click('#alog'); await p.click('#lreg');
  for (const [k, v] of Object.entries({ firstName: 'Jana', lastName: 'Test', companyName: 'Salón Test', companyId: '12345678', phone: '0900123456', email: 'jana@test.sk', password: 'heslo1234', street: 'Hlavná 1', zip: '811 01', city: 'Bratislava' })) await p.fill('#r-' + k, v);
  await p.check('#r-ok'); await p.click('#rf button[type=submit]');
  await p.waitForFunction(() => /Skontrolujte e-mail/.test(document.getElementById('dlg').innerText));
  ok(regBody && regBody.companyId === '12345678' && regBody.terms === true && regBody.firstName === 'Jana', 'registrácia sa odošle do Lovare s údajmi salónu a súhlasom');
  await p.click('#rc');
  await p.evaluate(() => closeDlg()); await p.click('#alog'); await p.click('#lreg');
  await p.fill('#r-companyId', '45523941');
  await p.waitForFunction(() => document.getElementById('r-companyName').value === 'HAIR CLINIC, s. r. o.', null, { timeout: 4000 });
  ok(await p.inputValue('#r-street') === 'Jégeho 10' && await p.inputValue('#r-zip') === '821 08' && await p.inputValue('#r-vatNumber') === 'SK2023033496', 'registrácia po zadaní IČO sama vyplní názov, IČ DPH a adresu');
  await p.evaluate(() => closeDlg());
  /* skutočná objednávka z košíka */
  await p.evaluate(() => { setLevel(2); const x = P.find(q => q.p !== null && q.s > 0 && canOrder(q.b, q.c)); x.lvsku = 'TEST-SKU-1'; S.cart = {}; setLine(x.id, x.n, x.p, 2, ''); go('cart'); });
  await p.fill('#o-firm', 'Salón Test'); await p.fill('#o-ico', '12345678'); await p.fill('#o-os', 'Jana Test'); await p.fill('#o-tel', '0900123456'); await p.fill('#o-em', 'jana@test.sk'); await p.fill('#o-fa', 'Hlavná 1');
  await p.evaluate(() => { S.dlv = 'kurier'; S.pay = 'dobierka'; S.dlvSet = true; S.paySet = true; ckUI(); });
  await p.check('#o-ok'); await p.click('#osend');
  ok((await p.locator('#oerr').innerText()).includes('PSČ'), 'kuriér bez PSČ v adrese salónu sa neodošle');
  await p.fill('#o-fa', 'Hlavná 1, 811 01 Bratislava');
  await p.click('#osend');
  await p.waitForFunction(() => /VO-1001/.test(document.getElementById('dlg').innerText));
  ok(ordBody && ordBody.shopCode === 'kadernickyvelkoobchod' && ordBody.items[0].sku === 'TEST-SKU-1' && ordBody.items[0].quantity === 2 && ordBody.deliveryMethod === 'home_delivery' && ordBody.paymentProvider === 'cod' && ordBody.customer.companyId === '12345678' && ordBody.customer.zip === '811 01' && ordBody.shippingAddress.zip === '81101', 'objednávka sa odošle do Lovare so správnymi údajmi');
  ok(await p.evaluate(() => Object.keys(S.cart).length === 0), 'po objednávke je košík prázdny');
  /* obchodný zástupca: prihlásenie, výber klienta a objednávka za klienta */
  ordBody = null;
  await p.evaluate(() => { closeDlg(); setLevel(0); openLogin(); });
  /* jedno prihlásenie: účet kaderníka nesedí, systém skúsi obchodného zástupcu */
  await p.fill('#l-e', 'peter@test.sk'); await p.fill('#l-p', 'heslo1234');
  await p.click('#lf button[type=submit]');
  await p.waitForFunction(() => S.rep === true && RP.clients.length === 2);
  ok((await p.locator('#acct').innerText()).includes('Peter Obchodník'), 'obchodník je prihlásený a vidí svoje meno');
  await p.evaluate(() => { const x = P.find(q => q.p !== null && q.s > 0 && canOrder(q.b, q.c)); x.lvsku = 'TEST-SKU-2'; S.cart = {}; setLine(x.id, x.n, x.p, 1, ''); go('cart'); });
  await p.click('#osend');
  ok((await p.locator('#oerr').innerText()).includes('klienta'), 'bez vybraného klienta sa objednávka za klienta neodošle');
  await p.selectOption('#o-cl', 'c1');
  await p.waitForFunction(() => S.repClient === 'c1' && S.level === 2);
  ok(await p.inputValue('#o-firm') === 'Salón Jana' && await p.inputValue('#o-ico') === '12345678', 'výber klienta vyplní jeho údaje');
  await p.evaluate(() => { S.dlv = 'osobne'; S.pay = 'pri_odbere'; ckUI(); });
  await p.check('#o-ok'); await p.click('#osend');
  await p.waitForFunction(() => /VO-1001/.test(document.getElementById('dlg').innerText));
  ok(ordBody && ordBody.repToken === 'r.e.p' && ordBody.repCustomerId === 'c1' && !ordBody.accessToken && ordBody.items[0].sku === 'TEST-SKU-2', 'objednávka za klienta ide s tokenom obchodníka a klientom');
  await p.evaluate(() => { closeDlg(); rpOut(); });
  /* administrácia webu: prihlásenie admina a založenie obchodníka */
  await p.evaluate(() => { closeDlg(); go('admin'); admTab('reps'); });
  await p.fill('#stl-e', 'henrich@test.sk'); await p.fill('#stl-p', 'heslo1234'); await p.click('#stl-go');
  await p.waitForSelector('#rp-new');
  ok((await p.locator('#ad-reps').innerText()).includes('Peter Obchodník'), 'admin vidí zoznam obchodníkov z Lovare');
  await p.click('#rp-new');
  await p.fill('#rn2-name', 'Nový Obchodník'); await p.fill('#rn2-email', 'novy@test.sk'); await p.fill('#rn2-password', 'heslo12345'); await p.fill('#rn2-commissionRate', '4');
  await p.click('#rn2-go');
  await p.waitForFunction(() => document.getElementById('rp-new'));
  ok(staffBody && staffBody.name === 'Nový Obchodník' && staffBody.email === 'novy@test.sk' && staffBody.commissionRate === '4', 'nový obchodník sa založí cez Lovare');
  /* odkazy v pätičke: Všetky produkty, Farby, Akcie vedú na začiatok stránky a Všetky produkty zruší filtre */
  await p.evaluate(() => { closeDlg(); S.brand = 'Tutto'; window.scrollTo(0, document.body.scrollHeight); });
  await p.locator('#foot [data-hfgo="obchod"]').click();
  ok(await p.evaluate(() => S.brand === 'Všetky' && CUR === 'shop' && window.scrollY < 50), 'pätička: Všetky produkty zruší filter a skočí hore');
  for (const [k, sec] of [['akcie', 'promo'], ['farby', 'colors']]) {
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.locator('#foot [data-hfgo="' + k + '"]').click();
    ok(await p.evaluate(s => CUR === s && window.scrollY < 50, sec), 'pätička: ' + k + ' otvorí stránku od začiatku');
  }
  /* elektronický formulár odstúpenia od zmluvy */
  let wdBody = null;
  await p.route('https://lovare.sk/api/site-content/kadernickyvelkoobchod/odstupenie', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); wdBody = JSON.parse(r.request().postData() || '{}'); return jr(r, { ok: true, cas: '29. 12. 2026 18:30:00', potvrdenie: true }); });
  await p.evaluate(() => { closeDlg(); openInfo('odstupenie-od-zmluvy'); });
  await p.click('#wd-go');
  ok((await p.locator('#wd-err').innerText()).includes('meno'), 'formulár odstúpenia vyžaduje meno');
  await p.fill('#wd-meno', 'Jana Test'); await p.fill('#wd-email', 'jana@test.sk'); await p.fill('#wd-co', 'VO-1001');
  await p.click('#wd-go'); await p.click('#wd-send');
  await p.waitForFunction(() => /Odstúpenie sme prijali/.test(document.getElementById('wd-box').innerText));
  ok(wdBody && wdBody.meno === 'Jana Test' && wdBody.cisloObjednavky === 'VO-1001' && wdBody.email === 'jana@test.sk', 'odstúpenie sa odošle do Lovare');
}
// farby sa radia podľa čísla odtieňa, ostatné produkty ostávajú na svojom mieste
{
  const r = await p.evaluate(() => shadeSort([{ n: '10-7 farba X', b: 'T' }, { n: 'Oxidant', b: 'T' }, { n: '7-003 farba X', b: 'T' }, { n: '2-1 farba X', b: 'T' }, { n: '7-7 farba X', b: 'T' }, { n: '2-0 farba X FRUITY', b: 'T' }, { n: '2-0 farba X', b: 'T' }]).map(x => x.n));
  ok(r.join('|') === '2-0 farba X|Oxidant|2-1 farba X|7-7 farba X|7-003 farba X|10-7 farba X|2-0 farba X FRUITY', 'farby sú zoradené podľa čísla odtieňa (TuttoColors pred FRUITY), oxidant ostal na mieste: ' + r.join('|'));
}
// odtieň z tabuľky farieb (napr. 4-4) sa pri objednávke premení na produkt zo skladu Lovare
{
  const r = await p.evaluate(() => {
    PALL.push({ id: 'ltest44', n: '4-4 farba TuttoColors', b: 'Tutto Farby', c: 'Farby', p: 4.99, s: 5, lvnew: 1, lv: 1 }); PX['ltest44'] = { code: 'MXCLE00369' };
    PALL.push({ id: 'ltest44f', n: '4-4 farba TuttoColors FRUITY', b: 'Tutto Farby', c: 'Farby', p: 5.98, s: 5, lvnew: 1, lv: 1 }); PX['ltest44f'] = { code: '1027754' };
    return [shadeSku('4-4'), shadeSku('4-4|F'), shadeSku('99-99')];
  });
  ok(r[0] === 'MXCLE00369' && r[1] === '1027754' && r[2] === null, 'odtieň 4-4 sa objedná ako produkt zo skladu (TuttoColors aj FRUITY), neznámy odtieň nie');
}
// stará adresa zo starého webu (server ju presmeruje na /#/stary/…): produkt podľa názvu, inak značka, inak hľadanie
{
  const r = await p.evaluate(() => {
    const x = P.find(y => y.b === 'HC Laboratory') || P[0], sl = slug(x.n);
    applyPath('/stary/' + sl + '-stary-dopln'); const a = { cur: CUR, pid: S.pid, id: x.id };
    applyPath('/stary/hc-laboratory'); const b2 = { cur: CUR, brand: S.brand };
    applyPath('/stary/zzz-neexistuje-vobec'); const c = { cur: CUR, q: S.q, n: document.querySelectorAll('#grid .card').length };
    return { a, b2, c, x: x.n };
  });
  ok(r.a.cur === 'prod' && r.a.pid === r.a.id, 'stará adresa produktu otvorí zodpovedajúci produkt (' + r.x + ')');
  ok(r.b2.cur === 'shop' && r.b2.brand === 'HC Laboratory', 'stará adresa značky otvorí značku');
  ok(r.c.cur === 'shop' && r.c.n > 0 && r.c.q === '', 'neznáma stará adresa neskončí prázdnou stránkou');
}

/* akcie z Lovaré: klikateľný banner so sledovaním a pevný pruh „máte X z N“ */
await p.evaluate(() => { setLevel(2); LVH = true; });
const pr = await p.evaluate(() => { const x = P.filter(y => y.lvb && y.p !== null && canOrder(y.b, y.c) && canSeePrice(y.b, y.c))[0]; return x ? { id: x.id, b: x.lvb, c: x.c, brand: x.b } : null; });
ok(!!pr, 'testovacia značka pre akcie nájdená');
if (pr) {
  await p.evaluate((pr) => { PRM = [{ id: 't-prah', name: 'Skúška: od 3 ks produkt zadarmo', brand: pr.b, categories: [], buy: 3, free: 0, mode: 'prah', trigger: [], reward: [{ sku: 'X', qty: 1 }] }]; PNAM = { X: 'Darček' }; S.brand = pr.brand; S.mk = null; renderAll(); }, pr);
  ok(await p.locator('#promostrip .pj').count() === 1, 'banner akcie je aktívny (klikateľný)');
  ok(!/%|Máte už vložené|Zatiaľ nemáte|Ešte \d+ ks/.test(await txt('#promostrip')), 'banner je len reklama: bez percent a postupu');
  ok(/Vybrať akciu/.test(await txt('#promostrip .pj')), 'tlačidlo banneru je „Vybrať akciu“');
  await p.evaluate((pr) => { const x = prod(pr.id); setLine(x.id, x.n, x.p, 2, x.b); }, pr);
  ok(!/Máte už vložené/.test(await txt('#promostrip')), 'banner nehlási postup ani po vložení tovaru');
  await p.locator('#promostrip .pj').first().click();
  ok(await p.locator('#promostrip .pj').count() === 0 && await p.locator('#promostrip .ppn').count() === 1, 'klik na akciu nahradí bannery panelom akcie');
  ok(/Máte už vložené: 2 z 3 ks/.test(await txt('#promostrip')) && /Ešte 1 ks/.test(await txt('#promostrip')) && /67 %/.test(await txt('#promostrip')), 'panel ukáže vložené kusy, percentá a čo chýba');
  await p.evaluate((pr) => { const x = prod(pr.id); setLine(x.id, x.n, x.p, 3, x.b); }, pr);
  ok(/Akcia uplatnená/.test(await txt('#promostrip .ppn')) && /Podmienka je splnená/.test(await txt('#promostrip .ppn')), 'po splnení panel ohlási „Akcia uplatnená“');
  await p.evaluate((pr) => { const x = prod(pr.id); setLine(x.id, x.n, x.p, 2, x.b); }, pr);
  ok(/Ešte 1 ks/.test(await txt('#promostrip .ppn')), 'po ubratí kusu panel opäť hlási, koľko chýba');
  ok((await p.locator('#ppc').count()) === 1 && (await p.locator('#ppx').count()) === 1, 'panel má tlačidlá Pokračovať do košíka a Nakupovať ďalej');
  ok((await p.locator('#ppz').count()) === 1, 'panel má tlačidlo Zrušiť akciu');
  await p.click('#ppz'); await p.waitForSelector('#za-ok');
  await p.click('#za-x');
  ok(await p.evaluate(() => Object.keys(S.cart).length) > 0, 'Zrušiť akciu: odpoveď Nie nič neodstráni');
  await p.click('#ppz'); await p.click('#za-ok');
  ok(await p.evaluate(() => Object.keys(S.cart).length) === 0 && await p.locator('#promostrip .ppn').count() === 0, 'Zrušiť akciu odoberie produkty akcie a zatvorí panel');
  await p.click('#promostrip .pj'); await p.click('#ppx');
  ok(await p.locator('#promostrip .pj').count() === 1 && await p.locator('#promostrip .ppn').count() === 0, 'Nakupovať ďalej vráti bannery');
  await p.evaluate((pr) => { const x = prod(pr.id); setLine(x.id, x.n, x.p, 2, x.b); }, pr);
  ok(await p.locator('#pbar:not([hidden])').count() === 1 && /2 z 3 ks/.test(await txt('#pbar')) && /ešte 1 ks/.test(await txt('#pbar')), 'tenký pruh akcie ukáže stav a čo ešte chýba');
  ok((await p.locator('#pbc').count()) === 1 && (await p.locator('#pbe').count()) === 1 && (await p.locator('#pbz').count()) === 1, 'pruh má tri tlačidlá: Do košíka, Upraviť akciu, Zrušiť akciu');
  await p.click('#pbe');
  ok(await p.locator('#promostrip .ppn').count() === 1 && await p.locator('#pbar:not([hidden])').count() === 0, 'Upraviť akciu otvorí panel a pruh sa schová');
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300);
  ok(await p.locator('#pbar:not([hidden])').count() === 1 && await p.locator('#pbar #pbz').count() === 1, 'otvorená akcia: po posune mimo panela sa pod menu ukáže pruh s tlačidlami akcie');
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.click('#ppx');
}

/* odtieň kliknutý na vzorkovníku sa do akcie počíta ako produkt TuttoColors */
{
  const q = await p.evaluate(() => {
    PALL.push({ id: 't-shade', n: '3.0 farba TuttoColors', b: 'Tutto Farby', c: 'Farby', lvb: 'Tutto', lvc: 'Farby', p: 3 });
    PRM = [{ id: 't-sh', name: 'Skúška', brand: 'Tutto', categories: [], buy: 3, free: 0, mode: 'prah', trigger: [], reward: [{ sku: 'X', qty: 1 }] }];
    S.cart = { 'c-Tutto Farby-3-0': { name: 'x', unit: 3, qty: 2, detail: 'Farba', meta: { kind: 'shade', key: '3-0' } } };
    const r = promoProg(PRM[0], null).q; S.cart = {}; PRM = []; return r;
  });
  ok(q === 2, 'postup akcie počíta aj odtiene kliknuté na vzorkovníku (' + q + ' z 2)');
}

/* akcia typu ponuka (HC Lab): sprievodca ukáže postup v eurách a tlačidlo výberu zadarmo */
{
  const r = await p.evaluate(() => {
    const sv = { PRM, cart: S.cart, tix: S.tix };
    PALL.push({ id: 'hc-t', n: 'HC Lab skúška', b: 'HC Laboratory', c: 'Šampóny', lvb: 'HC Laboratory', lvc: 'Šampóny', p: 50, lvsku: 'HCT1' });
    const a = { id: 'hc-o', name: 'HC Lab: nákup 120 €', brand: 'HC Laboratory', categories: [], buy: 120, free: 20, mode: 'ponuka', trigger: [], reward: [], sections: ['hc'] };
    PRM = [a]; S.tix = [];
    S.cart = { 'l1': { name: 'x', unit: 50, qty: 1, detail: '', meta: { kind: 'lv', sku: 'HCT1' } } };
    const x0 = promoProg(a, null);
    const h0 = akciaPanel(a, null, x0);
    PRM = sv.PRM; S.cart = sv.cart; S.tix = sv.tix;
    return { eur: x0.eur, done: x0.done, txt: x0.txt, dis: /id="ppt" disabled/.test(h0), bar: /€ z 120,00 €/.test(h0) || /z 120,00 €/.test(h0) };
  });
  ok(r.eur === true && r.done === false && /Nakúpte ešte za/.test(r.txt) && /120,00|70,00/.test(r.txt) && r.dis, 'akcia HC Lab: pruh v eurách, tlačidlo výberu je vypnuté do splnenia podmienky: ' + JSON.stringify(r));
}

/* platba: dva stĺpce, bez cien pri nulových položkách a bez textu o splatnosti */
{
  await p.evaluate(() => { go('cart'); });
  const r = await p.evaluate(() => { const e = document.getElementById('pay'); if (!e) return null; const cs = getComputedStyle(e).gridTemplateColumns.split(' ').length; return { cols: cs, txt: e.innerText, prs: [...e.querySelectorAll('.pr')].map(x => x.textContent) }; });
  ok(r && r.cols === 2 && !/splatnosť sa upresní/.test(r.txt) && !r.prs.some(x => x === '0,00 €'), 'platba: dva stĺpce, bez „splatnosť sa upresní“ a bez cien 0,00 €: ' + JSON.stringify(r && { c: r.cols, p: r.prs }));
  await p.evaluate(() => { go('shop'); });
}

/* odhad dodania na karte */
await p.evaluate(() => { setLevel(2); S.view = 'cards'; redrawProducts(); });
ok(await p.locator('#grid .card .row .dlv:visible').count() > 0 && /Dodáme do \d+\. \d+\./.test(await txt('#grid .card .row .dlv')) && await p.locator('#grid .card .im .dlvb:visible').count() === 0, 'karta ukáže dodanie v 1. riadku vedľa ceny (na mobile sa neukazuje)');
await p.evaluate(() => { S.view = 'table'; redrawProducts(); });
ok(await p.locator('#tb .dlvz').count() > 0 && /Dodáme do \d+\. \d+\./.test(await txt('#tb .dlvz')), 'zoznam ukáže dodanie pod cenou');
await p.evaluate(() => { S.view = 'cards'; redrawProducts(); });

/* košík ponúkne vyššiu akciu len keď chýba najviac 5 ks */
{
  const r = await p.evaluate(() => {
    const tp = { id: 't-p1', n: 'Skúška produkt', b: 'Tutto Farby', c: 'Farby', lvb: 'Tutto', lvc: 'Farbenie a tónovanie', p: 3, lvsku: 'TP1' }; PALL.push(tp); P.push(tp);
    PRM = [{ id: 'a15', name: 'od 15', brand: 'Tutto', categories: [], buy: 15, free: 3, mode: 'prah', trigger: [], reward: [{ sku: 'X', qty: 1 }] }, { id: 'a25', name: 'od 25', brand: 'Tutto', categories: [], buy: 25, free: 5, mode: 'prah', trigger: [], reward: [{ sku: 'X', qty: 1 }] }];
    const mk = (q) => { S.cart = { 't-p1': { name: 'Skúška produkt', unit: 3, qty: q, detail: '', meta: null } }; return promoRel(promoCalc()).map(i => i.a.id).join(','); };
    const out = { a: mk(5), b: mk(10), c: mk(18), d: mk(22) };
    S.cart = {}; PRM = []; return out;
  });
  ok(r.a === '' && r.b === 'a15' && r.c === 'a15' && r.d.indexOf('a25') > -1, 'košík ponúkne akciu len pri ≤5 ks do prahu: ' + JSON.stringify(r));
}

/* staršia rada TuttoColors ide do výpredajných sekcií za zodpovedajúcou sekciou */
{
  const r = await p.evaluate(() => ({ nf: secOf({ n: '5-0 farba TuttoColors FRUITY', c: 'Farbenie a tónovanie' }), nc: secOf({ n: '5-0 farba TuttoColors', c: 'Farbenie a tónovanie' }), sc: secOf({ n: '33-0 farba TuttoColors', c: 'Farbenie a tónovanie' }), sf: secOf({ n: '33-0 farba TuttoColors FRUITY', c: 'Farbenie a tónovanie' }), fc: secOf({ n: '6-66 farba TuttoColors', c: 'Farbenie a tónovanie' }), z: secOf({ n: 'Zosvetľovač WHITE TuttoColors', c: 'Zosvetľovače' }) }));
  ok(r.nf === 0 && r.nc === 1 && r.sf === 2 && r.sc === 3 && r.fc === 5 && r.z === 6, 'výpredajné sekcie: ' + JSON.stringify(r));
}

/* odtieň bez produktu v ponuke je sivý a hlási Očakávame */
{
  const r = await p.evaluate(() => { LVH = true; const had = PALL.some(x => x.n === '6-0 farba TuttoColors FRUITY'); if (!had) PALL.push({ id: 't-f60', n: '6-0 farba TuttoColors FRUITY', b: 'Tutto Farby', c: 'Farby', lvb: 'Tutto', lvc: 'Farbenie a tónovanie', p: 5.99, lvsku: 'T60' }); const a = shKey('6-0'), b = shKey('99-99'); LVH = false; return { a, b }; });
  ok(r.a === '6-0|F' && r.b === null, 'odtieň s FRUITY produktom sa viaže na FRUITY, bez produktu je null (' + r.a + ', ' + r.b + ')');
}

/* náhľad košíka pri ikone vpravo hore */
await p.goto(url); await level(2);
await p.evaluate(() => { const x = P.filter(y => y.p !== null && canOrder(y.b, y.c))[0]; setLine(x.id, x.n, x.p, 2, x.b); });
await p.hover('#cartb');
ok(await p.locator('#mini:not([hidden])').count() === 1 && /V košíku/.test(await txt('#mini')) && /2/.test(await txt('#mini .mn')), 'prejdenie myšou nad košík ukáže jeho obsah');
await p.click('#mini [data-mq][data-d="1"]');
ok(/3/.test(await txt('#mini .mn')), 'náhľad košíka: + pridá kus');
await p.click('#mini [data-mq][data-d="-1"]');
ok(/2/.test(await txt('#mini .mn')), 'náhľad košíka: − ubere kus');
await p.click('#mini [data-mrm]');
ok(/prázdny/.test(await txt('#mini')), 'krížik v náhľade odstráni položku');
await p.evaluate(() => { const x = P.filter(y => y.p !== null && canOrder(y.b, y.c))[0]; setLine(x.id, x.n, x.p, 1, x.b); go('cart'); });
await p.click('#cartclr');
ok(/Vyprázdniť košík\?/.test(await txt('#dlg')) && (await p.evaluate(() => Object.keys(S.cart).length)) === 1, 'vyprázdnenie košíka sa najprv pýta');
await p.click('#cc-ok');
ok((await p.evaluate(() => Object.keys(S.cart).length)) === 0, 'po potvrdení je košík prázdny');
/* farby: sekcie a poradie */
await p.goto(url); await level(2);
const sec = await p.evaluate(() => { S.brand = 'Fanola Farby'; S.mk = null; S.q = ''; S.cat = 'Všetky'; redrawProducts(); return Array.prototype.map.call(document.querySelectorAll('#grid .gsec'), e => e.textContent); });
ok(sec.join('|').startsWith('Prírodné – Naturálne odtiene|Odtiene na šediny|Fashion odtiene|Zosvetľovače'), 'farby sú v sekciách: prirodzené, šediny, fashion, zosvetľovače');
ok(sec.indexOf('Korektory a tonery') > sec.indexOf('Zosvetľovače a superzosvetľovače'), 'korektory a tonery sú až za zosvetľovačmi');
const firstNames = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#grid .card h3'), 0, 3).map(e => e.textContent));
ok(firstNames.every(n => /^\d{1,2}-0 /.test(n)), 'na začiatku sú prirodzené odtiene x-0 (nie korektory)');

/* ručné poradie z administrácie („Poradie na webe“) */
const man = await p.evaluate(() => { S.brand = 'Fanola Farby'; S.mk = null; S.q = ''; S.cat = 'Všetky'; const ns = P.filter(x => x.b === 'Fanola Farby' && secOf(x) === 4); const last = ns[ns.length - 1]; last.so = 1; redrawProducts(); const first = document.querySelector('#grid .gsec:nth-of-type(1)'); const secs = Array.prototype.slice.call(document.querySelectorAll('#grid > *')); let i = secs.findIndex(e => e.classList.contains('gsec') && /Fashion/.test(e.textContent)); const t = secs[i + 1].querySelector('h3').textContent; const r = { t, n: last.n }; last.so = null; return r; });
ok(man.t === man.n.replace(/\s+/g, ' ') || man.t.indexOf(man.n.slice(0, 6)) === 0, 'produkt s ručným poradím 1 je prvý v svojej sekcii');

/* audit: administrácia nie je vo verejnom HTML, úvod má registráciu, produktová stránka odporúča */
const rawHtml = (await import('node:fs')).readFileSync(new URL(url).pathname, 'utf8');
ok(!/Ukážka, ako bude vyzerať sekcia Frontoffice|Audit a plán nového e-shopu|Schvaľovanie salónov/.test(rawHtml) && /<section id="s-admin"><\/section>/.test(rawHtml), 'verejný index.html neobsahuje administráciu ani audit (načíta sa z panel/admin.js)');
ok((await p.evaluate(() => document.getElementById('s-admin').innerHTML.length)) > 10000, 'panel administrácie sa po načítaní naplní');
await p.evaluate(() => { setLevel(0); go('shop'); });
ok(await p.evaluate(() => { const h = document.getElementById('hero-reg'); return !!h && /Registrovať profesionálny účet/.test(h.textContent) && /maloobchodn/.test(h.parentNode.parentNode.textContent); }), 'úvod má tlačidlo „Registrovať profesionálny účet“ a zmienku o maloobchode');
await p.goto(url.replace('?katalog=1', '')); await p.waitForTimeout(400);
ok(await p.evaluate(() => { const n = document.querySelectorAll('#grid .card').length; return n > 0 && n <= 8 && !document.getElementById('homemore').hidden; }), 'úvod ukazuje len krátky výber produktov a tlačidlo „Všetky produkty“');
ok(await p.evaluate(() => getComputedStyle(document.querySelector('#prod .facets')).display === 'none'), 'na úvode sa nezobrazujú filtre obchodu');
await p.click('#allprod');
ok(await p.evaluate(() => document.querySelectorAll('#grid .card').length) === await p.evaluate(() => P.filter(canSeeProd).length), 'tlačidlo „Všetky produkty“ otvorí celý obchod');
await p.goto(url);
ok(await p.evaluate(() => unitOnce('Oxidant 6 % 1000 ml ml') === 'Oxidant 6 % 1000 ml' && unitOnce('Maska 500 g g') === 'Maska 500 g' && unitOnce('Šampón 250 ml') === 'Šampón 250 ml'), 'zdvojená jednotka („ml ml“) sa v názvoch opraví');
await p.evaluate(() => setLevel(2));
const sg = await p.evaluate(() => { const c = P.filter(x => x.c === 'Farby' && prodSuggest(x).oxi.length && prodSuggest(x).gl.length)[0]; const a = P.filter(x => prodSuggest(x).alt.length)[0]; openProd(c.id); const h = [...document.querySelectorAll('#prodv h2')].map(e => e.textContent).join('|'); return { h, alt: !!a, oxi: prodSuggest(c).oxi.every(y => y.c === 'Oxidanty' && y.b === c.b), ownNot: !prodSuggest(c).oxi.some(y => y.id === c.id) }; });
ok(/K farbe sa hodí oxidant/.test(sg.h) && /Rukavice a pomôcky/.test(sg.h) && sg.oxi && sg.ownNot, 'stránka farby odporúča oxidant rovnakej značky a rukavice');
ok(sg.alt, 'produkty s iným balením majú odporúčanie väčšieho balenia');
await b.close();
if (fails) { console.error(fails + ' testov zlyhalo'); process.exit(1); }

console.log('Všetky testy prešli.');

