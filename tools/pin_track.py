"""Applica la spilla originale CLAUD-IA in ogni fotogramma, seguendo il movimento del rever.

Uso:  python tools/pin_track.py sorgente_1080x1920.mp4 uscita.mp4 spilla.png cx cy diametro [--occlude a-b]
  --occlude a-b  fotogrammi in cui una mano passa davanti al rever: lì il tracciamento non è affidabile, quindi
                 la posizione è tracciata in avanti fino ad a, all'indietro dall'ultimo fotogramma fino a b e
                 interpolata nel mezzo; la spilla è disegnata solo dove sotto c'è la giacca (la mano la copre).
  --squash a-b-c-d:s  rever girato di tre quarti (camminata): la spilla si restringe in orizzontale fino al
                 fattore s tra i fotogrammi a e b, resta così fino a c e torna intera a d (prospettiva).
  --jacket       la spilla resta disegnata solo dove sotto c'è la giacca (non sborda sulla camicia o sul fondo).
  (cx, cy) = centro della spilla nel PRIMO fotogramma (posa di riposo), in pixel del sorgente.
Il rever è tracciato con optical flow (Lucas-Kanade) sui punti caratteristici attorno alla spilla; lo spostamento
mediano, lisciato su 5 fotogrammi, sposta la spilla. La spilla non viene mai generata dal modello video: forma e
colori restano quelli dello SVG. Stampa lo scarto finale (deve essere ~0 per le clip da riposo a riposo).
Requisiti: ffmpeg, numpy, opencv-python, Pillow.
"""
import sys, subprocess, numpy as np, cv2
from PIL import Image, ImageFilter
args=[a for a in sys.argv[1:] if not a.startswith('--')]
src,out,pin_png=args[0],args[1],args[2]; cx,cy,d=int(args[3]),int(args[4]),int(args[5])
occ=None
if '--occlude' in sys.argv:
    a_,b_=sys.argv[sys.argv.index('--occlude')+1].split('-'); occ=(int(a_),int(b_))
sq=None
if '--squash' in sys.argv:
    r_,s_=sys.argv[sys.argv.index('--squash')+1].split(':'); sq=([int(v) for v in r_.split('-')],float(s_))
def sx(i):
    if not sq: return 1.0
    (a,b,c,d_),s=sq
    if i<=a or i>=d_: return 1.0
    if i<b: t=(i-a)/(b-a)
    elif i<=c: t=1.0
    else: t=(d_-i)/(d_-c)
    t=t*t*(3-2*t); return 1-(1-s)*t
JACKET='--jacket' in sys.argv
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
def track(seq):
    prev=g(seq[0]); m=np.zeros_like(prev); m[cy-R:cy+R,cx-R:cx+R]=255
    pts=cv2.goodFeaturesToTrack(prev,200,0.01,6,mask=m)
    pos=[(cx,cy,len(pts))]; px,py=float(cx),float(cy)
    for f in seq[1:]:
        G=g(f)
        nxt,st,err=cv2.calcOpticalFlowPyrLK(prev,G,pts,None,winSize=(21,21),maxLevel=3)
        ok=st[:,0]==1; dlt=(nxt-pts)[ok][:,0]
        dx,dy=np.median(dlt,0); px+=dx; py+=dy
        pos.append((px,py,int(ok.sum())))
        m=np.zeros_like(G); m[int(py)-R:int(py)+R,int(px)-R:int(px)+R]=255
        pts=cv2.goodFeaturesToTrack(G,200,0.01,6,mask=m); prev=G
    return pos
pos=track(frames)
if occ:
    a,b=occ; back=track(frames[::-1])[::-1]
    for i in range(len(frames)):
        if i>=b: pos[i]=back[i]
        elif i>a:
            t=(i-a)/(b-a); pos[i]=(pos[a][0]*(1-t)+back[b][0]*t, pos[a][1]*(1-t)+back[b][1]*t, pos[i][2])
P=np.array([[p[0],p[1]] for p in pos],float)
k=np.ones(5)/5; Ps=np.stack([np.convolve(np.pad(P[:,i],2,mode='edge'),k,'valid') for i in range(2)],1)
print('min pts %d  max shift %.1f px  end drift %.1f'%(min(p[2] for p in pos), np.abs(P-P[0]).max(), np.abs(P[-1]-P[0]).max()))
enc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-crf','12','-preset','medium','-pix_fmt','yuv420p',out],stdin=subprocess.PIPE)
ref=np.median(frames[0][cy-d:cy+d,cx-d:cx+d].reshape(-1,3)[np.abs(frames[0][cy-d:cy+d,cx-d:cx+d].reshape(-1,3).astype(int)-np.median(frames[0][cy-d:cy+d,cx-d:cx+d].reshape(-1,3),0)).sum(1)<60],0)
for i,(f,(x,y)) in enumerate(zip(frames,Ps)):
    x,y=int(round(x)),int(round(y)); k_=sx(i)
    pn,sn=pin,sh
    if k_<1: pn=pin.resize((max(2,round(d*k_)),d),Image.LANCZOS); sn=sh.resize((max(2,round((d+12)*k_)),d+12),Image.LANCZOS)
    lay=Image.new('RGBA',(W,H),(0,0,0,0)); lay.alpha_composite(sn,(x-sn.width//2-4+6,y-d//2-2)); lay.alpha_composite(pn,(x-pn.width//2,y-d//2))
    if occ or JACKET:  # la spilla resta solo dove sotto c'è la giacca
        jac=(np.abs(f.astype(int)-ref).sum(2)<70).astype(np.uint8)*255
        jac=cv2.GaussianBlur(cv2.erode(jac,np.ones((3,3),np.uint8)),(5,5),0)
        la=np.asarray(lay).copy(); la[...,3]=(la[...,3].astype(int)*jac//255).astype(np.uint8); lay=Image.fromarray(la)
    im=Image.fromarray(f).convert('RGBA'); im.alpha_composite(lay)
    enc.stdin.write(np.asarray(im.convert('RGB')).tobytes())
enc.stdin.close(); enc.wait()
np.savetxt(out+'.track.txt',np.c_[P,Ps],fmt='%.1f')
