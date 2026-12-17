"""Nové fotografie Nevitaly (PREHLAD-NAHRAT.csv) -> site/img/nev-<kod>.webp + data/fotky-nevitaly.json (id produktu -> obrázok).
Použitie: python3 -I tools/spracuj-nevitaly-fotky.py <priečinok_s_fotografiami>
Pár: katalógové číslo (pole 'cat' v Money) alebo EAN. Hlavná fotka = 01-produkt-v-prostredi.png."""
import csv, json, os, sys
from PIL import Image
SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(ROOT, 'data', 'katalog-kvo.json'), encoding='utf-8'))
d = d if isinstance(d, list) else d['items']
by = {}
for i in d:
    for k in ('cat', 'ean'):
        if i.get(k):
            by.setdefault(i[k], i)
out, miss = {}, []
for r in list(csv.reader(open(os.path.join(SRC, 'PREHLAD-NAHRAT.csv'), encoding='utf-8-sig'), delimiter=';'))[1:]:
    code = r[0].split('_')[0]
    it = by.get(code) or by.get(r[3])
    p = os.path.join(SRC, r[4], '01-produkt-v-prostredi.png')
    if not it or not os.path.exists(p):
        miss.append(code + ' ' + r[1] + ' ' + r[2] + (' (bez fotky)' if it else ' (nie je v katalógu)'))
        continue
    im = Image.open(p).convert('RGB')
    im.thumbnail((640, 640))
    fn = 'img/nev-%s.webp' % code
    im.save(os.path.join(ROOT, 'site', fn), 'WEBP', quality=82)
    out[it['id']] = fn
json.dump(out, open(os.path.join(ROOT, 'data', 'fotky-nevitaly.json'), 'w'), indent=0)
open(os.path.join(ROOT, 'data', 'fotky-nevitaly-chybaju.txt'), 'w', encoding='utf-8').write('\n'.join(miss) + '\n')
print('priradených:', len(out), 'preskočených:', len(miss))
