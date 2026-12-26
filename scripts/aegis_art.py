"""The golden shield of the fire horse: a thin dome of light one can see through, a spark running along its rim.

    python scripts/aegis_art.py
"""
import math
from PIL import Image
W,H,N=80,61,8           # eight pixels to a cell (siege-engine/grid.ts)
strip=Image.new("RGBA",((W+8)*N,H))
for n in range(N):
    f=Image.new("RGBA",(W+8,H))
    for y in range(H):
        for x in range(W):
            u=(x+.5-W/2)/(W/2); v=(H-y-.5)/H
            r=math.hypot(u,v)
            if r>1: continue
            edge=(1-r)*min(W/2,H)
            a=math.atan2(v,u)                      # 0 east .. pi west
            run=max(0,math.cos((a-math.pi*((n+.5)/N))))**24
            back=max(0,math.cos((a-math.pi*((n+.5)/N)+.5)))**40
            if edge<1.4: c=(255,214,96,235)
            elif edge<3: c=(255,190,66,120)
            else:
                k=max(0,1-edge/17)
                c=(255,206,92,int(24+60*k*k))
            if run>.35 and edge<3: c=(255,250,222,255)
            elif run>.6 and edge<6.5: c=(255,236,170,120)
            f.putpixel((x+4,y),c)
    strip.paste(f,(n*(W+8),0))
strip.save("assets/camp/power-aegis.png",optimize=True)
