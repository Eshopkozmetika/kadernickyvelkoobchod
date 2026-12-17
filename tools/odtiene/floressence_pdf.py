import cv2,numpy as np,pytesseract,re,json
img=cv2.imread('/tmp/pdfs/flohi-1.png');H,W=img.shape[:2];g=cv2.cvtColor(img,cv2.COLOR_BGR2GRAY)
bg=np.median(img[int(H*0.02):int(H*0.04),int(W*0.45):int(W*0.55)].reshape(-1,3),0)
dd=pytesseract.image_to_data(g,config='--psm 11',output_type=pytesseract.Output.DICT)
labs=[]
for i,t in enumerate(dd['text']):
    t=t.strip()
    if re.fullmatch(r'\d{1,2}/\d{1,3}',t) and dd['height'][i]>20:
        labs.append((t,dd['left'][i],dd['top'][i],dd['width'][i],dd['height'][i]))
print(len(labs))
res={};crops=[];seen6=[]
for t,x,y,w,h in sorted(labs,key=lambda a:(a[2]//80,a[1])):
    cx=x+w//2;y0=y+h+int(h*0.3);y1=y0+int(h*2.6);x0=cx-int(w*0.45);x1=cx+int(w*0.45)
    p=img[y0:y1,x0:x1].reshape(-1,3).astype(float)
    d=np.abs(p-bg).sum(1);p=p[d>60]
    if len(p)<50: print('málo',t);continue
    lum=p@np.array([0.114,0.587,0.299]);lo,hi=np.percentile(lum,[35,92]);s=p[(lum>=lo)&(lum<=hi)]
    c=s.mean(0)[::-1].astype(int);k=t
    if t=='6/36':
        seen6.append(x)
        if len(seen6)==2 or x>W*0.5: k='6/34'
    res[k.replace('/','-')]='#%02x%02x%02x'%tuple(c)
    crops.append((k,cv2.resize(img[y0-h:y1,x0-10:x1+10],(120,200)),tuple(int(q) for q in c[::-1])))
json.dump(res,open('/tmp/FLO.json','w'))
cols=14;rows=(len(crops)+cols-1)//cols;sh=np.full((rows*250,cols*130,3),255,np.uint8)
for n,(k,im,b) in enumerate(crops):
    y,x=(n//cols)*250,(n%cols)*130;sh[y:y+200,x:x+120]=im;cv2.rectangle(sh,(x,y+202),(x+120,y+222),b,-1);cv2.putText(sh,k,(x+2,y+242),0,0.5,(0,0,255),1)
cv2.imwrite('/tmp/FLO-sheet.png',sh)
print(len(res),sorted(res))
