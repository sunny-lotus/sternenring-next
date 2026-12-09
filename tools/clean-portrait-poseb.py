# 立ち絵 poseB（ナハト・ヴォルト）の切りぬき残しの白を消し、b_body_clean.png を作る（元の b_body.png はそのまま。2026-12-09 自動改善）。プロジェクトの場所で動かす
from PIL import Image, ImageFilter
import numpy as np, os
def box(a,r):
  for ax in (0,1):
    for _ in range(2):
      c=np.cumsum(np.pad(a,[(r+1,r) if i==ax else (0,0) for i in (0,1)],mode='edge'),axis=ax)
      n=a.shape[ax]; a=(np.take(c,range(2*r+1,2*r+1+n),axis=ax)-np.take(c,range(0,n),axis=ax))/(2*r+1)
  return a
def dil(m,n=1):
  for _ in range(n):
    d=m.copy(); d[1:]|=m[:-1]; d[:-1]|=m[1:]; d[:,1:]|=m[:,:-1]; d[:,:-1]|=m[:,1:]; m=d
  return m
# 髪のすき間（まわりとつながらない白）を探す範囲と、さわらない顔の範囲
S={'nacht':((262,5,470,185),(322,88,428,192)),'volt':((250,5,470,210),(290,85,395,200))}
W=Image.new('RGB',(1600,1500),(40,30,45))
for i,(k,(hb,fb)) in enumerate(S.items()):
  m=Image.open(f'assets/portraits/{k}/b_body.png').convert('RGBA'); a=np.asarray(m).astype(float); rgb,al=a[...,:3],a[...,3]
  mn=rgb.min(2); H,Wd=al.shape
  hair=np.zeros((H,Wd),bool); hair[hb[1]:hb[3],hb[0]:hb[2]]=1; hair[fb[1]:fb[3],fb[0]:fb[2]]=0
  clear=al<20
  seed=hair&(mn>236)&~clear
  # 白のかたまり：中心に余裕のある所だけ（髪のつやの細い線は残す）
  core=~dil(~seed,1); hole=core.copy()
  for _ in range(12): hole=dil(hole)&hair&(mn>222)|hole
  hole|=dil(clear|hole,16)&hair&(mn>243); bg=clear|hole
  # 外とつながるふちの白も、3px まで外側あつかい
  for _ in range(3): bg|=dil(bg)&(mn>232)
  near=dil(bg,3)&~bg
  solid=~dil(bg,4)&(mn<225)
  wt=solid.astype(float); f=[]
  for r in (6,12,24):
    w=box(wt,r); f.append((w,[box(rgb[...,c]*wt,r) for c in range(3)]))
  F=np.zeros_like(rgb); done=np.zeros((H,Wd),bool)
  for w,c in f:
    t=(w>.12)&~done
    for q in range(3): F[...,q][t]=c[q][t]/w[t]
    done|=t
  F[~done]=rgb[~done]*.6
  A=np.clip((255-mn)/np.maximum(255-F.min(2),25),0,1)
  out=a.copy(); na=al.copy(); t=near&(mn>F.min(2))
  na[t]=np.minimum(al[t],A[t]*255)
  q=np.maximum(A,.08)[...,None]; un=np.clip((rgb-255*(1-q))/q,0,255)
  un=np.maximum(un,F*.8); out[...,:3][t]=un[t]; na[bg]=0; out[...,3]=na
  r=Image.fromarray(out.round().astype('uint8'),'RGBA'); r.save(f'assets/portraits/{k}/b_body_clean.png',optimize=True)
  print(k,'hole px',int(hole.sum()),'edge',int(t.sum()))
  for j,x in enumerate((m,r)):
    c=x.crop((170,0,570,375)).resize((800,750),Image.LANCZOS); W.paste(c,(800*j,750*i),c)
W.save(os.environ['TEMP']+'/c336.jpg')
