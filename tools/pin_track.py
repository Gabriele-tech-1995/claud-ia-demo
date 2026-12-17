"""Applica la spilla originale CLAUD-IA in ogni fotogramma, seguendo il movimento del rever.

Uso:  python tools/pin_track.py sorgente_1080x1920.mp4 uscita.mp4 spilla.png cx cy diametro
  (cx, cy) = centro della spilla nel PRIMO fotogramma (posa di riposo), in pixel del sorgente.
Il rever è tracciato con optical flow (Lucas-Kanade) sui punti caratteristici attorno alla spilla; lo spostamento
mediano, lisciato su 5 fotogrammi, sposta la spilla. La spilla non viene mai generata dal modello video: forma e
colori restano quelli dello SVG. Stampa lo scarto finale (deve essere ~0 per le clip da riposo a riposo).
Requisiti: ffmpeg, numpy, opencv-python, Pillow.
"""
import sys, subprocess, numpy as np, cv2
from PIL import Image, ImageFilter
src,out,pin_png=sys.argv[1],sys.argv[2],sys.argv[3]; cx,cy,d=int(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6])
W,H=1080,1920
pin=Image.open(pin_png).convert('RGBA').resize((d,d),Image.LANCZOS)
sh=Image.new('RGBA',(d+12,d+12),(0,0,0,0)); sh.paste((20,25,15,255),(6,6),pin.split()[3].point(lambda v:int(v*0.45))); sh=sh.filter(ImageFilter.GaussianBlur(2.5))
dec=subprocess.Popen(['ffmpeg','-v','error','-i',src,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
frames=[]
while True:
    b=dec.stdout.read(W*H*3)
    if len(b)<W*H*3: break
    frames.append(np.frombuffer(b,np.uint8).reshape(H,W,3))
g=lambda f: cv2.cvtColor(f,cv2.COLOR_RGB2GRAY)
R=110
prev=g(frames[0]); m=np.zeros_like(prev); m[cy-R:cy+R,cx-R:cx+R]=255
pts=cv2.goodFeaturesToTrack(prev,200,0.01,6,mask=m)
pos=[(cx,cy,len(pts))]; px,py=float(cx),float(cy)
for f in frames[1:]:
    G=g(f)
    nxt,st,err=cv2.calcOpticalFlowPyrLK(prev,G,pts,None,winSize=(21,21),maxLevel=3)
    ok=st[:,0]==1; dlt=(nxt-pts)[ok][:,0]
    dx,dy=np.median(dlt,0); px+=dx; py+=dy
    pos.append((px,py,int(ok.sum())))
    m=np.zeros_like(G); m[int(py)-R:int(py)+R,int(px)-R:int(px)+R]=255
    pts=cv2.goodFeaturesToTrack(G,200,0.01,6,mask=m); prev=G
P=np.array([[p[0],p[1]] for p in pos],float)
k=np.ones(5)/5; Ps=np.stack([np.convolve(np.pad(P[:,i],2,mode='edge'),k,'valid') for i in range(2)],1)
print('min pts %d  max shift %.1f px  end drift %.1f'%(min(p[2] for p in pos), np.abs(P-P[0]).max(), np.abs(P[-1]-P[0]).max()))
enc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-crf','12','-preset','medium','-pix_fmt','yuv420p',out],stdin=subprocess.PIPE)
for f,(x,y) in zip(frames,Ps):
    im=Image.fromarray(f).convert('RGBA'); x,y=int(round(x)),int(round(y))
    im.alpha_composite(sh,(x-d//2-4,y-d//2-2)); im.alpha_composite(pin,(x-d//2,y-d//2))
    enc.stdin.write(np.asarray(im.convert('RGB')).tobytes())
enc.stdin.close(); enc.wait()
np.savetxt(out+'.track.txt',np.c_[P,Ps],fmt='%.1f')
