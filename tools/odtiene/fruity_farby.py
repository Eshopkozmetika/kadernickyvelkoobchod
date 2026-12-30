import cv2,numpy as np,json,sys,re
sys.argv=['x'];exec(open('/tmp/sw3.py').read().split("for f in ['p-2'")[0])
def colors(img,dx=-0.043,dy=0.05,rr=0.016):
    h,w=img.shape[:2];res={};crops=[]
    for (t,x,y,ww,hh) in ocr_nums(img).values():
        cx=int(x+ww/2-0.063*w);cy=int(y+dy*w);r=int(rr*w)
        patch=img[max(0,cy-r):cy+r,max(0,cx-r):cx+r].reshape(-1,3).astype(float)
        lum=patch@np.array([0.114,0.587,0.299]);bg=patch.min(1)>235;patch=patch[~bg] if (~bg).sum()>50 else patch;lum=patch@np.array([0.114,0.587,0.299]);lo,hi=np.percentile(lum,[65,98]);sel=patch[(lum>=lo)&(lum<=hi)]
        c=sel.mean(0)[::-1].astype(int);res[t.replace('.','-')]='#%02x%02x%02x'%tuple(c)
    return res
F={}
for p in (2,3,4,5): F.update(colors(cv2.imread(f'/tmp/fr/p-{p}.png')))
json.dump(F,open('/tmp/F.json','w'))
s=open('/home/claude/kadernickyvelkoobchod/site/index.html',encoding='utf-8').read()
m=re.search(r"var TUTTO=\{\s*C:'([^']+)'.*?F:'([^']+)'",s,re.S);Fl=m.group(2).split()
print(len(F),'chýba:',[k for k in Fl if k not in F])
