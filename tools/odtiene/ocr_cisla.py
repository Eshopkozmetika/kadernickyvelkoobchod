import cv2,numpy as np,pytesseract,re,json,sys
sys.path.insert(0,'/tmp')
def ocr_nums(img):
    h,w=img.shape[:2];out={}
    g=cv2.cvtColor(img,cv2.COLOR_BGR2GRAY)
    variants=[img,cv2.cvtColor(cv2.threshold(g,110,255,cv2.THRESH_BINARY)[1],cv2.COLOR_GRAY2BGR),cv2.cvtColor(cv2.threshold(g,60,255,cv2.THRESH_BINARY)[1],cv2.COLOR_GRAY2BGR)]
    for v in variants:
        for psm in (11,12,6):
            d=pytesseract.image_to_data(v,config=f'--psm {psm}',output_type=pytesseract.Output.DICT)
            for i,t in enumerate(d['text']):
                t=t.strip().replace(',','.')
                if re.fullmatch(r'\d{1,2}\.\d{1,3}',t) and d['height'][i]>w*0.012:
                    x,y,ww,hh=d['left'][i],d['top'][i],d['width'][i],d['height'][i]
                    out.setdefault((round(x/40),round(y/40)),(t,x,y,ww,hh))
    return out
for f in ['p-2','p-3','p-4','p-5']:
    img=cv2.imread(f'/tmp/fr/{f}.png');o=ocr_nums(img)
    print(f,len(o),sorted({v[0] for v in o.values()}))
