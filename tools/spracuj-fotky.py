#!/usr/bin/env python3
"""Spracuje fotky produktov z rozbalených priečinkov Obrázky.
Použitie: python3 -I tools/spracuj-fotky.py <priecinok> [<priecinok> ...]
Nájde súbory podľa mena z Money (data/katalog-kvo.json, pole "if"), zmenší ich na max. 640 px,
uloží ako WebP do site/img/ a zapíše mapu data/fotky-mapa.json (meno súboru -> img/xxx.webp)."""
import json, os, re, sys, hashlib
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAXPX = 640


def unesc(s):
    return re.sub(r'#U([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), s)


def main(dirs):
    items = json.load(open(os.path.join(ROOT, 'data', 'katalog-kvo.json'), encoding='utf-8'))
    items = items if isinstance(items, list) else items.get('items', items)
    index = {}
    for d in dirs:
        for r, _, fs in os.walk(d):
            for f in fs:
                if f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
                    p = os.path.join(r, f)
                    index.setdefault(unesc(f).lower(), []).append(p)
    out = os.path.join(ROOT, 'site', 'img')
    os.makedirs(out, exist_ok=True)
    mapa, chyba = {}, []
    for name in sorted({i['if'] for i in items if i.get('if')}):
        cands = index.get(name.lower())
        if not cands:
            chyba.append(name)
            continue
        src = max(cands, key=os.path.getsize)
        try:
            im = Image.open(src)
            if im.mode in ('RGBA', 'LA', 'P'):
                im = im.convert('RGBA')
                bg = Image.new('RGB', im.size, (255, 255, 255))
                bg.paste(im, mask=im.split()[-1])
                im = bg
            else:
                im = im.convert('RGB')
            im.thumbnail((MAXPX, MAXPX), Image.LANCZOS)
            slug = re.sub(r'[^a-z0-9]+', '-', name.lower().rsplit('.', 1)[0]).strip('-')[:40] or 'foto'
            fn = '%s-%s.webp' % (slug, hashlib.md5(name.encode('utf-8')).hexdigest()[:6])
            im.save(os.path.join(out, fn), 'WEBP', quality=80, method=6)
            mapa[name] = 'img/' + fn
        except Exception as e:
            chyba.append(name + ' (' + str(e)[:40] + ')')
    json.dump(mapa, open(os.path.join(ROOT, 'data', 'fotky-mapa.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    open(os.path.join(ROOT, 'data', 'fotky-chybaju.txt'), 'w', encoding='utf-8').write('\n'.join(chyba) + '\n')
    print('spracovaných:', len(mapa), 'chýba:', len(chyba))


if __name__ == '__main__':
    main(sys.argv[1:])
