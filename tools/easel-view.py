# 画架の絵：王道の遠景の絵（美術室）を切り出し、左上から描きすすめた途中の水彩にする
from PIL import Image,ImageFilter,ImageOps,ImageDraw,ImageChops
import random,math
s=Image.open('assets/backdrops/kingsroad_day_v01.jpg').convert('RGB'); print(s.size); W,H=s.size
import sys
box=(900,330,900+760,330+570); a=s.crop(box).resize((512,384),Image.LANCZOS)
paper=Image.new('RGB',a.size,(244,236,220)); random.seed(5)
g=ImageOps.autocontrast(a.convert('L').filter(ImageFilter.GaussianBlur(0.7))); e=ImageChops.subtract(g.filter(ImageFilter.GaussianBlur(1.3)),g); e=e.point(lambda v:min(140,max(0,v-9)*5)) # 鉛筆の下描き
pencil=Image.composite(Image.new('RGB',a.size,(112,100,96)),paper,e)
m=Image.new('L',a.size,0); d=ImageDraw.Draw(m)
for i in range(420):
  x=random.random()*512; lim=384*(0.80-0.50*(x/512)**1.5)+18*math.sin(x/37); y=random.random()*lim
  l=26+random.random()*46; t=random.uniform(-.25,.25); d.line([x-l,y-l*t,x+l,y+l*t],fill=255,width=random.randint(10,22))
m=ImageChops.multiply(m.filter(ImageFilter.GaussianBlur(2.2)),Image.new('L',a.size,236)); edge=Image.new('L',a.size,0); ImageDraw.Draw(edge).rectangle((16,16,496,368),fill=255); m=ImageChops.multiply(m,edge.filter(ImageFilter.GaussianBlur(3)))
o=Image.composite(a,pencil,m); o.save('assets/forest/easel_view.webp',quality=86)
