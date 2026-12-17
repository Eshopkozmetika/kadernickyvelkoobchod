"""Niu_Tech (Nevitaly BB/CC = pôvodné značenie): farby z fotiek vzorkovníka + dlaždice s kruhom."""
import cv2,numpy as np,json,re,sys
from PIL import Image,ImageDraw,ImageFont
items=json.load(open('/tmp/niu-items.json'))
FIX={12:'7/73',21:'7/36',28:'10/11',32:'10/19',33:'6/22',37:'7/8',42:'7/34',47:'7/55'}  # opravy čítania čísel (overené na kontrolnom hárku)
col={}
for n,(f,t,x,y,w,h) in enumerate(items):
    t=FIX.get(n,t)
    img=cv2.imread(f);img=cv2.resize(img,(2040,int(img.shape[0]*2040/img.shape[1])))
    cx=x+w//2;y0=y+int(h*4.6);y1=min(img.shape[0],y+int(h*7))
    p=img[y0:y1,max(0,cx-int(h*1.4)):cx+int(h*1.4)].reshape(-1,3).astype(float)
    mx=p.max(1);mn=p.min(1);keep=~((mn>170)&((mx-mn)/(mx+1)<0.15))
    p=p[keep] if keep.sum()>30 else p
    lum=p@np.array([0.114,0.587,0.299]);lo,hi=np.percentile(lum,[40,92]);s=p[(lum>=lo)&(lum<=hi)]
    c=s.mean(0)[::-1].astype(int);col.setdefault(t.replace('/','-'),'#%02x%02x%02x'%tuple(c))
json.dump(col,open('/tmp/NT.json','w'))
d=json.load(open('/home/claude/kadernickyvelkoobchod/data/katalog-kvo.json',encoding='utf-8'));d=d if isinstance(d,list) else d['items']
m={}
try: font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',54);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',26)
except Exception: font=small=ImageFont.load_default()
for i in d:
    if i['b']!='Nevitaly Farby' or i['c']!='Farby': continue
    if not re.search(r'BB farba|CC Color|NIU_TECH',i['n']): continue
    mm=re.match(r'(\d{1,2}-\d{1,3})\s',i['n'])
    if not mm or mm.group(1) not in col: continue
    k=mm.group(1);hexc=col[k]
    im=Image.new('RGB',(600,600),(250,247,242));d_=ImageDraw.Draw(im)
    d_.ellipse((110,70,490,450),fill=(255,255,255),outline=(225,218,208),width=3)
    d_.ellipse((125,85,475,435),fill=hexc)
    d_.text((300,505),k.replace('-','/'),font=font,fill=(40,36,40),anchor='mm')
    d_.text((300,555),'Nevitaly NIU_TECH',font=small,fill=(120,110,100),anchor='mm')
    fn=f'img/nevitaly-{k}.webp';im.save('/home/claude/kadernickyvelkoobchod/site/'+fn,'WEBP',quality=84);m['Nevitaly Farby|'+k]=fn
print(len(col),'odtieňov z fotiek;',len(m),'produktov v katalógu:',sorted(x.split('|')[1] for x in m))
o=json.load(open('/home/claude/kadernickyvelkoobchod/data/fotky-odtiene.json'));o.update(m)
json.dump(o,open('/home/claude/kadernickyvelkoobchod/data/fotky-odtiene.json','w'),indent=0)
