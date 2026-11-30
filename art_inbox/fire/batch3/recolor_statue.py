# 農夫小石像改成村莊裡的顏色：灰紫身體 → 粉米色石頭；草帽 → 亮一點的黃色（保留明暗紋理）
import sys
from PIL import Image
import numpy as np
im=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float)
r,g,b=im[...,0],im[...,1],im[...,2]; mx=im.max(2); mn=im.min(2); sat=mx-mn; lum=im.mean(2)
white=(mn>238)&(sat<12)
hat=(r>g+12)&(g>b+12)&~white            # 草帽：偏橘黃
body=~white&~hat
out=im.copy()
L=lum/ max(1,lum[body].mean())
T=np.array([150,112,118.0])               # 村莊石像的粉米色
out[body]=np.clip(T[None,:]*L[body][:,None],0,255)
Lh=lum/max(1,lum[hat].mean()); H=np.array([200,150,58.0])
out[hat]=np.clip(H[None,:]*Lh[hat][:,None],0,255)
Image.fromarray(out.astype('uint8')).save(sys.argv[2])
