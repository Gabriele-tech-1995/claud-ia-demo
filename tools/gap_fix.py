"""Ripulisce le fessure tra le dita: pixel misti pelle+blu che il key lascia viola.
Frazione di sfondo stimata dal blu in eccesso sul verde (la pelle ha B<G, lo sfondo B-G=182).
Uso: gapfix.py sorgente.mp4 key.mp4 (stacked, stessa larghezza) uscita.mp4"""
import sys, subprocess, numpy as np, cv2
src, key, out = sys.argv[1:4]
def rd(f, h, w):
    raw = subprocess.run(['ffmpeg','-v','error','-i',f,'-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(-1,h,w,3)
w = int(subprocess.run(['ffprobe','-v','error','-show_entries','stream=width','-of','csv=p=0',key],capture_output=True,text=True).stdout.split()[0])
h = w*16//9
K = rd(key, 2*h, w); S = rd(src, 1920, 1080)
BG = np.array([252,70,0],np.float32)
e = subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{2*h}','-r','24','-i','-','-c:v','libx264','-crf','16','-preset','medium','-pix_fmt','yuv420p',out],stdin=subprocess.PIPE)
tot=0
for k in range(len(K)):
    p = cv2.resize(S[k],(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)
    c = K[k][:h].astype(np.float32); a = K[k][h:,:,0].astype(np.float32)/255
    B,G,R = p[...,0],p[...,1],p[...,2]
    m = (R > G+8) & (B > G+4) & (a > 0.05)
    inter = ((a > 0.99) & ~m).astype(np.float32)
    inter = cv2.erode(inter, np.ones((3,3),np.uint8))
    ws = cv2.GaussianBlur(inter,(0,0),4) + 1e-4
    F = np.dstack([cv2.GaussianBlur(c[...,i]*inter,(0,0),4)/ws for i in range(3)])
    ws2 = cv2.GaussianBlur(inter,(0,0),14) + 1e-4
    F2 = np.dstack([cv2.GaussianBlur(c[...,i]*inter,(0,0),14)/ws2 for i in range(3)])
    lo = (ws < 0.05)[...,None]
    F = np.where(lo, F2, np.maximum(F, F2*0.97))
    skin = (F[...,2] > F[...,1]+15) & (np.maximum(ws, ws2) > 0.02)
    m = m & skin
    bgf = np.clip((B-G-(F[...,0]-F[...,1]))/(182-(F[...,0]-F[...,1])),0,1)
    na = np.where(m, np.minimum(a, 1-bgf), a)
    c = np.where(m[...,None], F*na[...,None], c)
    # fessure sottili tra dita accostate: non sono sfondo ma una piega della pelle.
    # Dentro la sagoma chiusa la fessura diventa opaca, col colore originale senza il blu.
    solid = (a > 0.6).astype(np.uint8)
    closed = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
    crease = ((closed > 0) & (a < 0.98) & (cv2.erode(closed, np.ones((3,3),np.uint8)) > 0)).astype(np.float32)
    crease = cv2.GaussianBlur(crease,(0,0),0.7) * np.clip((R-90)/90,0,1)   # solo pixel con pelle, non il blu puro
    ds = p.copy(); ds[...,0] = np.minimum(B, G*0.8); ds = ds*0.5 + F*0.85*0.5
    na = na*(1-crease) + crease
    c = c*(1-crease[...,None]) + ds*crease[...,None]
    tot += m.sum()
    e.stdin.write(np.vstack([c.astype(np.uint8), np.dstack([(na*255+.5).astype(np.uint8)]*3)]).tobytes())
e.stdin.close(); e.wait(); print('pixel corretti', tot)
