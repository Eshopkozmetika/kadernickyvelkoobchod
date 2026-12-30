import json,os
from PIL import Image,ImageDraw,ImageFilter
base=Image.open('/mnt/user-data/uploads/cb8b1a8c-image.jpg').convert('RGB')
print(base.size)
s=base.size[0]/1735
box=(int(600*s),int(220*s),int(1100*s),int(1830*s))
b=base.crop(box);
cx,cy,r=int((880*s)-box[0]),int(770*s-box[1]),int(125*s)
def make(hexc,fn):
    im=b.copy();sh=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(sh)
    d.ellipse((cx-r,cy-r+8,cx+r,cy+r+8),fill=(0,0,0,70));sh=sh.filter(ImageFilter.GaussianBlur(10))
    im=Image.alpha_composite(im.convert('RGBA'),sh)
    d=ImageDraw.Draw(im);d.ellipse((cx-r-8,cy-r-8,cx+r+8,cy+r+8),fill=(255,255,255,255))
    d.ellipse((cx-r,cy-r,cx+r,cy+r),fill=hexc)
    im=im.convert('RGB');im.thumbnail((420,640),Image.LANCZOS)
    bg=Image.new('RGB',(420,640),'white');bg.paste(im,((420-im.width)//2,(640-im.height)//2));bg.save(fn,'WEBP',quality=82)
if __name__=='__main__':
    F=json.load(open('/tmp/F.json'));make(F['6-0'],'/tmp/test60.webp');make(F['10-0'],'/tmp/test100.webp')
    Image.open('/tmp/test60.webp').save('/tmp/t60.png');Image.open('/tmp/test100.webp').save('/tmp/t100.png')
