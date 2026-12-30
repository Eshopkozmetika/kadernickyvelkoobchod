import cv2,numpy as np,json,re,pytesseract
cl=cv2.imread('/tmp/tutto_v.jpg');S=3;cl=cv2.resize(cl,None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC)
H,W=cl.shape[:2];out={};crops=[]
for psm in (11,12):
    d=pytesseract.image_to_data(cl,config=f'--psm {psm}',output_type=pytesseract.Output.DICT)
    for i,t in enumerate(d['text']):
        t=t.strip().replace(',','.')
        if re.fullmatch(r'\d{1,2}\.\d{1,3}',t) and d['height'][i]>20:
            x,y,ww,hh=d['left'][i],d['top'][i],d['width'][i],d['height'][i]
            cx=int(x+ww/2);cy=int(y+hh+0.03*W);r=int(0.011*W)
            if cy+r>=H: continue
            p=cl[cy-r:cy+r,cx-r:cx+r].reshape(-1,3).astype(float)
            lum=p@np.array([0.114,0.587,0.299]);lo,hi=np.percentile(lum,[30,95]);s=p[(lum>=lo)&(lum<=hi)]
            c=s.mean(0)[::-1].astype(int);k=t.replace('.','-')
            if k not in out:
                out[k]='#%02x%02x%02x'%tuple(c);crops.append((k,cv2.resize(cl[cy-60:cy+60,cx-90:cx+90],(160,160)),tuple(int(v) for v in c[::-1])))
s=open('/home/claude/kadernickyvelkoobchod/site/index.html',encoding='utf-8').read()
C=re.search(r"var TUTTO=\{\s*C:'([^']+)'",s).group(1).split()
print(len(out),'chýba:',[k for k in C if k not in out])
json.dump(out,open('/tmp/C.json','w'))
cr=[c for c in crops if c[0] in C];cols=10;rows=(len(cr)+9)//10
sheet=np.full((rows*200,cols*170,3),255,np.uint8)
for n,(k,im,b) in enumerate(cr):
    y,x=(n//cols)*200,(n%cols)*170;sheet[y:y+160,x:x+160]=im;cv2.rectangle(sheet,(x,y+162),(x+160,y+178),b,-1);cv2.putText(sheet,k,(x+2,y+195),0,0.5,(0,0,0),1)
cv2.imwrite('/tmp/C-sheet.png',sheet)
