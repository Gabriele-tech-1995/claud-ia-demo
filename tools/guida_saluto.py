"""Fotogramma guida del saluto V5: mignolo accostato all'anulare (liquefazione locale, zero alla base)
e bordo della mano ripulito (scontorno e ricomposizione su blu piatto solo nella zona della mano).
Uso: python tools/guida_saluto.py posa-saluto.png uscita.png 9 2.2"""
import numpy as np, cv2, sys
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from key5_frame import key5
from PIL import Image
src,out,k=sys.argv[1],sys.argv[2],float(sys.argv[3])
im=np.array(Image.open(src).convert('RGB')).astype(np.float32)
H,W=im.shape[:2]
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
# liquefazione: il mignolo scivola verso l'anulare, di più in punta, zero alla base
dx=k*np.clip((556-yy)/(556-474),0,1.15)
wx=np.clip((223-xx)/10,0,1)*np.clip((xx-170)/15,0,1)
wy=np.clip((yy-440)/20,0,1)
mapx=xx-dx*wx*wy
warp=cv2.remap(im,mapx,yy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
# bordo pulito della mano: scontorno e ricomposizione su blu piatto, solo nella zona della mano
col,a=key5(warp.astype(np.uint8),sharp=float(sys.argv[4]) if len(sys.argv)>4 else 2.2,crease=False,blur=0.45)
r,g,b=warp[...,0],warp[...,1],warp[...,2]
bgm=(b-np.maximum(r,g))>150
bgc=np.median(warp[400:600,180:200][bgm[400:600,180:200]],axis=0)
comp=col*a[...,None]+bgc*(1-a[...,None])
z=np.zeros((H,W),np.float32); z[405:595,182:345]=1
z=cv2.GaussianBlur(z,(0,0),5)
res=warp*(1-z[...,None])+comp*z[...,None]
Image.fromarray(res.clip(0,255).astype(np.uint8)).save(out)
