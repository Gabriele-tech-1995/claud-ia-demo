"""Toglie il riflesso blu-viola dalle fessure tra le dita mosse in una clip scontornata da a_key (colore sopra, matte sotto).
Uso: python tools/despill_hand.py chiave.mp4 uscita.mp4  (zona della mano fissata in y0,y1,x0,x1)."""
import numpy as np,subprocess,sys,cv2
W,H=1080,1920
src,dst=sys.argv[1:3]
raw=subprocess.run(['ffmpeg','-v','error','-i',src,'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
K=np.frombuffer(raw,np.uint8).reshape(-1,2*H,W,3).copy()
y0,y1,x0,x1=300,760,0,560   # zona della mano che saluta
for f in K:
    c=f[y0:y1,x0:x1].astype(np.float32); a=f[H+y0:H+y1,x0:x1,0].astype(np.float32)[...,None]/255
    u=np.where(a>0.02,c/np.maximum(a,0.02),c)
    r,g,b=u[...,0],u[...,1],u[...,2]
    lim=np.minimum(g*0.92, r*0.80)          # pelle: blu sotto il verde e ben sotto il rosso
    b2=np.minimum(b,lim)
    # tolto il blu in eccesso, riporta il verde verso la pelle dove era stato schiacciato
    g2=np.maximum(g, np.minimum(r*0.78, g+(b-b2)*0.35))
    u2=np.stack([r,g2,b2],-1)
    f[y0:y1,x0:x1]=np.clip(u2*a,0,255).astype(np.uint8)
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{2*H}','-r','24','-i','-','-c:v','libx264','-crf','10','-pix_fmt','yuv420p',dst],stdin=subprocess.PIPE)
p.stdin.write(K.tobytes()); p.stdin.close(); p.wait()
