#!/usr/bin/env python3
"""Import produktov z exportov Money S3 (XML "zásoby") do katalógu dema.

Použitie:
  python3 -I tools/import-money.py <priečinok_s_xml> [--eshop Kadernickyvelkoobchod]

Výstup:
  data/katalog-kvo.json   – zdroj pravdy (všetky publikované produkty e-shopu)
  data/import-report.md   – čo sa vynechalo a prečo, produkty bez údajov
  site/index.html         – blok medzi /*KATALOG:START*/ a /*KATALOG:END*/ sa prepíše

Pravidlá:
  * berie sa len e-shop podľa --eshop (predvolene Kadernickyvelkoobchod),
  * kategória "Nepublikované" (Public=0) sa nezverejňuje,
  * položky s nulovou/zápornou cenou (akcie, štart balíky, letáky, vzorky) sa vynechajú,
  * duplicity (rovnaké GUID v dvoch súboroch) sa zlúčia,
  * žiadne údaje sa nevymýšľajú: čo v Money nie je, ostane prázdne.
"""
import sys, os, re, json, glob, collections
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESHOP = 'Kadernickyvelkoobchod'
args = [a for a in sys.argv[1:] if not a.startswith('--')]
ALL_ESHOPS = '--vsetky' in sys.argv  # bez filtra podľa e-shopu v Money (všetky produkty z exportu)
if '--eshop' in sys.argv:
    ESHOP = sys.argv[sys.argv.index('--eshop') + 1]
    args = [a for a in args if a != ESHOP]
if not args:
    sys.exit(__doc__)
SRC = args[0]

# ---- značky (poradie ako v menu dema) --------------------------------------
BRAND_BY_PARENT = {  # rodičovská kategória v Money -> značka na webe
    'NEVITA': 'Nevitaly', 'TUTTO': 'Tutto Farby', 'PURING': 'Puring',
    'FANOLA': 'Fanola', 'ORO THERAPY': 'Oro Therapy', 'HC LABORATORY': 'HC Laboratory',
    'JOICO': 'Joico', 'OLAPLEX': 'Olaplex', 'REVOX': 'Revox Plex',
}
BRAND_BY_GROUP = {  # názov skupiny (Skupina/Nazev) ako záloha
    'NEVITA': 'Nevitaly', 'TUTTO': 'Tutto Farby', 'PURING': 'Puring', 'FANOLA': 'Fanola',
    'ORO': 'Oro Therapy', 'HC': 'HC Laboratory', 'JOICO': 'Joico', 'OLAPLEX': 'Olaplex', 'REVOX': 'Revox Plex',
}
BRAND_NAME_RX = [  # posledná záchrana podľa názvu
    (r'oro\s*therapy', 'Oro Therapy'), (r'tutto', 'Tutto Farby'), (r'puring', 'Puring'),
    (r'nevita', 'Nevitaly'), (r'hc\s*lab', 'HC Laboratory'), (r'joico', 'Joico'),
    (r'olaplex', 'Olaplex'), (r'revox', 'Revox Plex'), (r'fanola|no yellow|botugen', 'Fanola'),
]
ORDER = ['Nevitaly', 'Nevitaly Farby', 'Tutto Farby', 'Puring', 'Fanola', 'Fanola Farby', 'Oro Therapy',
         'HC Laboratory', 'Revox Plex', 'Maria Nila', 'Joico', 'Olaplex',
         'Elektro', 'Nožnice', 'Kefy', 'Hrebene', 'Ostatné']
# Farby sa predávajú ako samostatná značka (ako Tutto Farby): Fanola Farby, Nevitaly Farby.
# Pomôcky, farebné masky a starostlivosť ostávajú pri hlavnej značke.
COLOR_TYPES = {'Farby', 'Oxidanty', 'Zosvetľovače', 'Korektory', 'Tonery'}
COLOR_BRANDS = {'Nevitaly': 'Nevitaly Farby', 'Fanola': 'Fanola Farby'}

# ---- typ produktu (kategória na webe) --------------------------------------
TYPE_RX = [  # poradie je dôležité – prvá zhoda vyhráva
    ('Pomôcky', r'pláštenk|štetec|miska|pumpa|hodiny|časovač|kľúč|rukavic|zástera|zástěra|tampón|vzorkovn|leták|taška|držiak|vešiak|fólia|hubka|stojan|vrecko|odsta[nň]ovač škvŕn|barrier'),
    ('Oxidanty', r'oxidant|oxid\.|emulzia|developer|aktivátor|activator'),
    ('Tonery', r'toner'),
    ('Zosvetľovače', r'zosvetľ|blonde dust|bleach|de color|dust fre'),
    ('Korektory', r'korektor|domiešavač'),
    ('Farebné masky', r'hyperkrom|color\s*&\s*co|maska color|color maska|terrae|farebn\w* mask|color mask'),
    ('Farby', r'^\s*\*?\s*\d{1,2}([-.]\d{1,3})?\s|\b(farba|colou?r cream|color cr[eé]ma|color crema|cc color|bb farba)\b|^\s*s\.\s?\d|\bice\b.*farba'),
    ('Tepelná ochrana', r'thermo|termo|heat\b|tepeln'),
    ('Šampóny', r'šampón|šamp\.|shampoo'),
    ('Kondicionéry', r'kondic|conditioner|balzám'),
    ('Masky a kúry', r'maska|masky|kúra|treatment|filler|lamin|ampul|botolife|keratin'),
    ('Oleje a séra', r'olej|sérum|serum|fluid|drops|crystal|kryštál|lotion|elixír'),
    ('Styling', r'style|styling|lak\b|lak na|gél|gel\b|pena|mousse|pasta|vosk|wax|hlina|clay|sprej|spray|gum\b|texx'),
]
DEFAULT_TYPE = 'Ostatná starostlivosť'
SHADE_TYPES = {'Farby'}


# Súbory s tovarom mimo kozmetických značiek (kategórie Elektro, Nožnice, Kefy, Hrebene, Ostatné).
# Kľúč = začiatok názvu súboru, hodnota = (značka/kategória na webe, typ).
NOVE_SUBORY = {
    'Elektro': ('Elektro', 'Elektro'), 'Noznice': ('Nožnice', 'Nožnice'), 'Efilacky': ('Nožnice', 'Efilačné nožnice'),
    'Hrebene': ('Hrebene', 'Hrebene'), 'Spotrebak': ('Ostatné', 'Spotrebný materiál'), 'Sponky': ('Ostatné', 'Sponky a vlásenky'),
    'Kefy': ('Kefy', 'Kefy'), 'Termix': ('Kefy', 'Termix'), 'TangleTeezer': ('Kefy', 'Tangle Teezer'),
}
WHOLESALE = 'Novyvelkoobchod.sk'  # e-shop v Money, podľa ktorého sa riadi zverejnenie nových súborov


def nove_pre(f):
    b = os.path.basename(f)
    for k, v in NOVE_SUBORY.items():
        if b.startswith(k):
            return v
    return None


def wholesale_published(z):
    for e in z.findall('eshop'):
        if e.findtext('eSaleName') != WHOLESALE:
            continue
        for s in e.findall('eSkup'):
            if (s.findtext('Public') or '1') == '1' and 'nepublikovan' not in (s.findtext('Name') or '').lower():
                return True
    return False


def clean_name(s):
    s = (s or '').replace('\xa0', ' ')
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'^[\*\.\s]+', '', s).strip()
    s = re.sub(r'\s*\*+$', '', s)
    return s


def num(x):
    try:
        return float((x or '0').replace(',', '.'))
    except ValueError:
        return 0.0


def brand_of(z, name):
    kv = None
    for e in z.findall('eshop'):
        if e.findtext('eSaleName') == ESHOP:
            kv = e
    path = []
    if kv is not None:
        for s in kv.findall('eSkup'):
            n = (s.findtext('Name') or '').strip()
            chain = [n]
            p = s.find('Parent')
            while p is not None:
                chain.append((p.findtext('Name') or '').strip())
                p = p.find('Parent')
            path.append(chain)
    # 1) rodičovská kategória
    for chain in path:
        for c in chain:
            if c.upper() in BRAND_BY_PARENT:
                return BRAND_BY_PARENT[c.upper()]
    # 2) názov kategórie obsahuje značku
    for chain in path:
        for c in chain:
            u = c.upper()
            for k, v in BRAND_BY_PARENT.items():
                if u.startswith(k):
                    return v
    # 3) názov produktu má prednosť pred zlou skupinou (Oro Therapy je v Money pod Fanolou)
    low = name.lower()
    if re.search(r'oro\s*therapy', low):
        return 'Oro Therapy'
    z0 = (z.findtext('Skupina/Zkratka0') or '').upper()
    if z0 in BRAND_BY_GROUP:
        return BRAND_BY_GROUP[z0]
    for rx, b in BRAND_NAME_RX:
        if re.search(rx, low):
            return b
    return None


def published(z):
    """Produkt je v e-shope zverejnený, ak má aspoň jednu kategóriu s Public=1 okrem 'Nepublikované'."""
    for e in z.findall('eshop'):
        if e.findtext('eSaleName') != ESHOP:
            continue
        for s in e.findall('eSkup'):
            if (s.findtext('Public') or '1') == '1' and 'nepublikovan' not in (s.findtext('Name') or '').lower():
                return True
    return False


def type_of(name):
    low = name.lower()
    for t, rx in TYPE_RX:
        if re.search(rx, low):
            return t
    return DEFAULT_TYPE


# Fotky, ktoré už z pôvodného e-shopu poznáme (overené odkazy z predchádzajúceho dema).
# Ostatné fotky pribudnú, keď sa spracujú súbory z priečinka Obrázky.
KNOWN_IM = {
    'ArganSampWeb.jpg': 'feed/ArganSampWeb-300x300-product_list.jpg',
    'InstantWeb.jpg': 'feed/InstantWeb-300x300-product_list.jpg',
    'Maska hydra 300ml.jpg': 'feed/Maska%20hydra%20300ml-300x300-product_list.jpg',
    'Termo control Nova formula.jpg': 'feed/Termo%20control%20Nova%20formula-500x500-product_list.jpg',
    'tuttooxid.jpg': 'feed/tuttooxid-500x500-product_list.jpg',
    'tuttocolor.jpg': 'feed/tuttocolor-500x500-product_list.jpg',
    'tuttoliquedremover.jpg': 'feed/tuttoliquedremover-500x500-product_list.jpg',
}
_nev = os.path.join(ROOT, 'data', 'fotky-nevitaly.json')
NEV_IM = json.load(open(_nev, encoding='utf-8')) if os.path.exists(_nev) else {}
_mapa = os.path.join(ROOT, 'data', 'fotky-mapa.json')
if os.path.exists(_mapa):  # vlastné spracované fotky (tools/spracuj-fotky.py) majú prednosť
    KNOWN_IM.update(json.load(open(_mapa, encoding='utf-8')))
_odt = os.path.join(ROOT, 'data', 'fotky-odtiene.json')
ODT = json.load(open(_odt, encoding='utf-8')) if os.path.exists(_odt) else {}
# Odtiene Tutto rieši samostatná tabuľka odtieňov v dieme, v zozname produktov by sa zdvojili.
HIDE_IN_LIST = lambda i: i['b'] == 'Tutto Farby' and i['sh']


def js(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def embed(items):
    path = os.path.join(ROOT, 'site', 'index.html')
    html = open(path, encoding='utf-8').read()
    P, PX = [], {}
    for i in items:
        if HIDE_IN_LIST(i):
            continue
        r = {'id': i['id'], 'c': i['c'], 'b': i['b'], 'n': i['n'], 'p': i['p'], 's': i['s']}
        if i['pm'] is not None:
            r['pm'] = i['pm']
        if i['sh']:
            r['sh'] = 1
        im = KNOWN_IM.get(i['if'])
        _m = re.match(r'(\d{1,2}[-.]\d{1,3})\s', i['n'])
        if _m and i['c'] == 'Farby':  # fotka krabičky s kruhom odtieňa podľa vzorkovníka
            _kk = _m.group(1).replace('.', '-')
            im = (ODT.get(i['b'] + '|F|' + _kk) if 'FLORESSENCE' in i['n'].upper() else None) or ODT.get(i['b'] + '|' + _kk) or im
        im = NEV_IM.get(i['id']) or im  # nové fotografie Nevitaly (data/fotky-nevitaly.json)
        if im:
            r['im'] = im
        P.append(r)
        x = {}
        if i['code']:
            x['code'] = i['code']
        if i['ean']:
            x['ean'] = i['ean']
        if i['d']:
            x['desc'] = i['d']
        if x:
            PX[i['id']] = x
    block = ('/*KATALOG:START – generuje tools/import-money.py z exportov Money, ručne neupravovať*/\n'
             'var P=[\n' + ',\n'.join(js(r) for r in P) + '\n];\n'
             'var PX=' + js(PX) + '; /* kód, EAN a opis z Money */\n'
             '/*KATALOG:END*/')
    html = re.sub(r"\nvar PX=\{p4:[^\n]*\n", '\n', html, count=1)  # staré ukážkové kódy
    m = re.search(r'/\*KATALOG:START.*?/\*KATALOG:END\*/', html, re.S)
    if m:
        html = html[:m.start()] + block + html[m.end():]
    else:
        m = re.search(r'var P=\[\n.*?\n\];', html, re.S)
        html = html[:m.start()] + block + html[m.end():]
    open(path, 'w', encoding='utf-8').write(html)
    print(f'V dieme: {len(P)} produktov v zozname (Tutto odtiene {sum(1 for i in items if HIDE_IN_LIST(i))} rieši tabuľka odtieňov)')


def main():
    seen, items, skipped = {}, [], collections.defaultdict(list)
    files = sorted(glob.glob(os.path.join(SRC, '*.xml')))
    if not files:
        sys.exit('V priečinku nie sú žiadne XML: ' + SRC)
    total = 0
    for f in files:
        root = ET.parse(f).getroot()
        nv = nove_pre(f)
        if root.tag == 'sluzby':  # zjednodušený export (názov, EAN, kód, cena s DPH)
            for sl in root.findall('sluzba'):
                total += 1
                g = lambda p: (sl.findtext(p) or '').strip()
                name = clean_name(g('oznacenie'))
                cena = num(g('jednotkovaCenaDPH'))
                if not nv:
                    skipped['Neznámy súbor'].append(name)
                    continue
                if cena < 0.1:
                    skipped['Nulová alebo záporná cena (akcia, balík, leták, vzorka)'].append(name)
                    continue
                code = g('kodTovaru')
                ean = g('eanKod')
                key = code or ean or re.sub(r'\W', '', name.lower())[:24]
                if key in seen:
                    skipped['Duplicita (rovnaké GUID v ďalšom súbore)'].append(name)
                    continue
                seen[key] = 1
                items.append({'id': 'k' + re.sub(r'\W', '', key).lower(), 'guid': key, 'n': name, 'b': nv[0], 'c': nv[1],
                              'sh': 0, 'p': round(cena, 4), 'pm': None, 'code': code, 'cat': '', 'ean': ean, 's': None,  # sklad v tomto exporte nie je (príde z Lovare)
                              
                              'vol': None, 'if': '', 'd': '', 'src': os.path.basename(f)})
            continue
        for z in root.find('SeznamZasoba').findall('Zasoba'):
            total += 1
            g = lambda p: (z.findtext(p) or '').strip()
            guid = g('KmKarta/GUID')
            name = clean_name(g('KmKarta/Popis'))
            if re.search(r'\bakcia\b', name, re.I):
                skipped['Akcia v Money (rieši sa balíkmi a akciami na webe)'].append(name)
                continue
            if nv and not wholesale_published(z):
                skipped['Nepublikované vo veľkoobchode (Money)'].append(name)
                continue
            if not nv and not ALL_ESHOPS and not any(e.findtext('eSaleName') == ESHOP for e in z.findall('eshop')):
                skipped['Nie je v e-shope ' + ESHOP].append(name)
                continue
            if guid in seen:
                skipped['Duplicita (rovnaké GUID v ďalšom súbore)'].append(name)
                continue
            seen[guid] = 1
            if not ALL_ESHOPS and not published(z):
                skipped['Nepublikované v Money'].append(name)
                continue
            prices = {}
            for p in z.findall('PC'):
                h = p.findtext('Hladina/Zkrat') or 'ZAKLAD'
                prices[h] = num(p.findtext('Cena1/Cena'))
            vo = prices.get('VELKOOBCHO', 0)
            if vo <= 0:
                skipped['Nulová alebo záporná cena (akcia, balík, leták, vzorka)'].append(name)
                continue
            if prices.get('ZAKLAD', 0) > 0:
                vo = prices['ZAKLAD']  # základná = veľkoobchodná cena (s DPH)
            b = nv[0] if nv else brand_of(z, name)
            if not b:
                skipped['Neznáma značka'].append(name)
                continue
            img = g('KmKarta/Obrazek').replace('\\', '/')
            t = nv[1] if nv else type_of(name)
            if t in COLOR_TYPES and b in COLOR_BRANDS:
                b = COLOR_BRANDS[b]
            # Starostlivosť Puring je v Money pod Tutto – na webe patrí k značke Puring (Tutto Farby ostávajú farby, korektory, oxidanty, zosvetľovače, pomôcky)
            if b == 'Tutto Farby' and t not in ('Farby', 'Korektory', 'Oxidanty', 'Zosvetľovače', 'Pomôcky'):
                b = 'Puring'
            code = g('KmKarta/UzivCode')
            items.append({
                'id': 'k' + (code or re.sub(r'\W', '', guid)[:8]).lower(),
                'guid': guid,
                'n': name,
                'b': b,
                'c': t,
                'sh': 1 if t in SHADE_TYPES else 0,
                'p': round(vo, 4),
                'pm': round(prices['MALOOBCHOD'], 4) if prices.get('MALOOBCHOD', 0) > 0 else None,
                'code': code,
                'cat': g('KmKarta/Katalog'),
                'ean': g('KmKarta/BarCode'),
                's': max(0, int(num(g('StavZasoby/Zasoba')) - num(g('StavZasoby/Rezervace')))),
                'vol': num(g('KmKarta/Objem')) or None,
                'if': os.path.basename(img) if img else '',
                'd': re.sub(r'\n{3,}', '\n\n', g('WWWPopis2')).strip(),
                'src': os.path.basename(f),
            })
    # jednotné ceny farieb s DPH (potvrdil majiteľ): farby, korektory a tonery danej línie
    CENY_FARIEB = {'Niu_Tech': 6.98, 'Floressence': 7.48, 'Tutto': 5.98, 'Fanola Color': 6.69, 'Oro Therapy': 7.59}
    for i in items:
        if i['c'] not in ('Farby', 'Korektory', 'Tonery'):
            continue
        nm = i['n'].upper()
        lin = None
        if i['b'] == 'Nevitaly Farby':
            if 'FLORESSENCE' in nm:
                lin = 'Floressence'
            elif ' CC ' in (' ' + nm + ' ') or ' BB ' in (' ' + nm + ' ') and i['c'] == 'Farby' or 'HYPERKROM' in nm or 'ZĽAVA' in nm:
                lin = None
            else:
                lin = 'Niu_Tech'
        elif i['b'] == 'Tutto Farby' and 'BEZ KRABIČKY' not in nm and i['p'] >= 5:  # staré farby (3,49 / 3,99 €) ostávajú za pôvodné ceny
            lin = 'Tutto'
        elif i['b'] == 'Fanola Farby' and 'NO YELLOW' not in nm:
            lin = 'Fanola Color'
        elif i['b'] == 'Oro Therapy':
            lin = 'Oro Therapy'
        if lin and i['p'] and i['p'] > 1:
            i['p'] = CENY_FARIEB[lin]
    # jedinečné id
    cnt = collections.Counter(i['id'] for i in items)
    n = collections.Counter()
    for i in items:
        if cnt[i['id']] > 1:
            n[i['id']] += 1
            i['id'] += '_' + str(n[i['id']])
    items.sort(key=lambda i: (ORDER.index(i['b']) if i['b'] in ORDER else 99, i['c'] != 'Farby' and 1 or 0, i['c'], i['n'].lower()))
    os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
    json.dump(items, open(os.path.join(ROOT, 'data', 'katalog-kvo.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)

    # ---- report
    rep = ['# Import z Money – správa', '',
           f'E-shop: **{ESHOP}**. Spracovaných {total} záznamov z {len(files)} súborov, do katalógu sa dostalo **{len(items)}** produktov.', '']
    byb = collections.Counter(i['b'] for i in items)
    rep += ['## Podľa značiek', ''] + [f'- {b}: {byb[b]}' for b in ORDER if byb[b]] + ['']
    byt = collections.Counter((i['b'], i['c']) for i in items)
    rep += ['## Podľa značky a typu', ''] + [f'- {b} › {c}: {v}' for (b, c), v in sorted(byt.items(), key=lambda x: (ORDER.index(x[0][0]), x[0][1]))] + ['']
    rep += ['## Vynechané', '']
    for k, v in skipped.items():
        if k.startswith('Nie je v e-shope'):
            rep.append(f'- {k}: {len(v)} (nepatria do tohto webu)')
        else:
            rep.append(f'- {k}: {len(v)}')
            rep += ['  - ' + x for x in v]
    rep += ['', '## Chýbajúce údaje', '',
            f'- bez EAN: {sum(1 for i in items if not i["ean"])}',
            f'- bez kódu (UzivCode): {sum(1 for i in items if not i["code"])}',
            f'- bez opisu: {sum(1 for i in items if not i["d"])}',
            f'- bez fotky v Money: {sum(1 for i in items if not i["if"])}',
            f'- zásoba 0: {sum(1 for i in items if i["s"] == 0)}', '']
    d = collections.Counter(i['ean'] for i in items if i['ean'])
    dup = [e for e, v in d.items() if v > 1]
    rep += [f'- duplicitné EAN ({len(dup)}): ' + ', '.join(dup[:20])]
    open(os.path.join(ROOT, 'data', 'import-report.md'), 'w', encoding='utf-8').write('\n'.join(rep) + '\n')

    embed(items)
    print(f'Produktov: {len(items)}')
    for k, v in skipped.items():
        print(f'  vynechané – {k}: {len(v)}')
    return items


if __name__ == '__main__':
    main()
