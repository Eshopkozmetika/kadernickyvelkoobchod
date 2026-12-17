import cv2,numpy as np,json,re
D='/tmp/fb/FANOLA/Fanola vzorkovník/'
X=[115,355,595,840,1080]
pages={
'Fanola-vzorkovnik-1.jpg':[(190,[(X[i],c) for i,c in enumerate('1.0 3.0 4.0 5.0 6.0'.split())]),(420,[(X[i],c) for i,c in enumerate('7.0 8.0 9.0 10.0'.split())]),(735,[(X[i],c) for i,c in enumerate('4.00 5.00 6.00 7.00 8.00'.split())]),(985,[(X[i],c) for i,c in enumerate('9.00 10.00'.split())]),(1320,[(X[i],c) for i,c in enumerate('4.03 5.03 6.03 7.03 8.03'.split())]),(1570,[(X[i],c) for i,c in enumerate('9.03 10.03'.split())])],
'Fanola-vzorkovnik-2x.jpg':[(185,[(X[i],c) for i,c in enumerate('1.10 5.1 6.1 7.1 8.1'.split())]),(430,[(X[i],c) for i,c in enumerate('9.1 10.1'.split())]),(725,[(X[i],c) for i,c in enumerate('5.11 6.11 7.11 8.11 9.11'.split())]),(965,[(X[0],'10.11')]),(1280,[(X[i],c) for i,c in enumerate('2.2 4.2 5.2 6.2'.split())]),(1590,[(X[i],c) for i,c in enumerate('4.22 5.22 8.2F 9.2F 10.2F'.split())])],
'Fanola-vzorkovnik-3.jpg':[(170,[(X[i],c) for i,c in enumerate('6.13 7.13 8.13 9.13 10.13'.split())]),(450,[(X[i],c) for i,c in enumerate('4.14 5.14 6.14 7.14 8.14'.split())]),(670,[(X[i],c) for i,c in enumerate('9.14 10.14'.split())]),(950,[(X[i],c) for i,c in enumerate('4.29 5.29 6.29 7.29'.split())]),(1250,[(X[i],c) for i,c in enumerate('5.3 6.3 7.3 8.3 9.3'.split())]),(1560,[(120,'10.3'),(585,'6.34'),(830,'7.34'),(1075,'8.34')])],
'Fanola-vzorkovnik-4.jpg':[(150,[(X[i],c) for i,c in enumerate('5.4 6.4 7.4 8.4'.split())]),(410,[(X[i],c) for i,c in enumerate('5.43 6.43 7.43 8.43'.split())]),(690,[(120,'6.44'),(355,'7.44'),(595,'8.44'),(835,'5.46'),(1070,'6.46')]),(975,[(X[i],c) for i,c in enumerate('4.5 5.5 6.5'.split())]),(1265,[(X[i],c) for i,c in enumerate('3.6 4.6 5.6 6.6 7.6'.split())]),(1560,[(X[i],c) for i,c in enumerate('4.66 5.66 6.66 7.66 R.66'.split())])],
'Fanola-vzorkovnik-5.jpg':[(170,[(X[i],c) for i,c in enumerate('4.8 5.8 6.8 7.8'.split())]),(460,[(X[i],c) for i,c in enumerate('11.0 11.1 11.2 11.13 11.3'.split())]),(720,[(X[i],c) for i,c in enumerate('11.7 12.0 12.1 12.2 12.13'.split())]),(1010,[(120,'12.7')]),(1550,[(X[i],c) for i,c in enumerate('6.04 7.04 8.04 9.04'.split())])]}
out={};crops=[]
for f,rows in pages.items():
    img=cv2.imread(D+f)
    for y,items in rows:
        for x,code in items:
            r=28;p=img[y-r:y+r,x-r:x+r].reshape(-1,3).astype(float)
            p=p[p.min(1)<235] if (p.min(1)<235).sum()>50 else p
            lum=p@np.array([0.114,0.587,0.299]);lo,hi=np.percentile(lum,[45,95]);s=p[(lum>=lo)&(lum<=hi)]
            c=s.mean(0)[::-1].astype(int);k=code.replace('.','-')
            out[k]='#%02x%02x%02x'%tuple(c)
            crops.append((k,cv2.resize(img[max(0,y-110):y+110,max(0,x-120):x+120],(160,160)),tuple(int(q) for q in c[::-1])))
json.dump(out,open('/tmp/FAN.json','w'))
cols=12;rows_=(len(crops)+cols-1)//cols;sh=np.full((rows_*200,cols*170,3),255,np.uint8)
for n,(k,im,b) in enumerate(crops):
    y,x=(n//cols)*200,(n%cols)*170;sh[y:y+160,x:x+160]=im;cv2.rectangle(sh,(x,y+162),(x+160,y+178),b,-1);cv2.putText(sh,k,(x+2,y+195),0,0.5,(0,0,0),1)
cv2.imwrite('/tmp/FAN-sheet.png',sh)
names=json.load(open('/home/claude/kadernickyvelkoobchod/data/katalog-kvo.json',encoding='utf-8'));names=names if isinstance(names,list) else names['items']
codes=set()
for i in names:
    if i['b']=='Fanola Farby' and i['c']=='Farby':
        m=re.match(r'(\d{1,2}[-.]\d{1,3})\s',i['n'])
        if m: codes.add(m.group(1).replace('.','-'))
print(len(out),len(codes),'chýba',sorted(codes-set(out)))
