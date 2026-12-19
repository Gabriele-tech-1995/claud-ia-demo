"""Scontorno di un singolo fotogramma con bordi della pelle puliti (usato da guida_saluto.py)."""
import numpy as np, cv2
def key5(frame, sharp=0.0, crease=True, blur=0.6):
    f = frame.astype(np.float32); r,g,b = f[...,0],f[...,1],f[...,2]
    spill = b - np.maximum(r,g)
    # sfondo locale: media dei pixel sicuramente blu, estesa ovunque
    sbg = (spill > 150).astype(np.float32)
    sm = cv2.resize(sbg,None,fx=.125,fy=.125,interpolation=cv2.INTER_AREA)
    fs = cv2.resize(f*sbg[...,None],None,fx=.125,fy=.125,interpolation=cv2.INTER_AREA)
    for s in (2,6,20):
        w = cv2.GaussianBlur(sm,(0,0),s)+1e-6
        est = np.dstack([cv2.GaussianBlur(fs[...,i],(0,0),s)/w for i in range(3)])
        if s==2: BG = est.copy(); ok = w>0.05
        else: BG = np.where(ok[...,None],BG,est); ok = ok | (w>0.02)
    BG = cv2.resize(BG,(f.shape[1],f.shape[0]),interpolation=cv2.INTER_LINEAR)
    a = 1 - np.clip((spill-25)/(130-25),0,1)
    # colore pieno locale del soggetto
    sure = cv2.erode((a>0.999).astype(np.uint8),np.ones((7,7),np.uint8)).astype(np.float32)
    den = cv2.GaussianBlur(sure,(0,0),3); F = cv2.GaussianBlur(f*sure[...,None],(0,0),3)/np.maximum(den[...,None],1e-4)
    den2 = cv2.GaussianBlur(sure,(0,0),10); F2 = cv2.GaussianBlur(f*sure[...,None],(0,0),10)/np.maximum(den2[...,None],1e-4)
    F = np.where((den<0.08)[...,None],F2,F)
    d = F-BG
    ap = np.clip(((f-BG)*d).sum(-1)/np.maximum((d*d).sum(-1),1),0,1)
    skin = (F[...,0]>110)&(F[...,0]>F[...,1]+20)&(F[...,1]>F[...,2]-15)&(np.maximum(den,den2)>0.01)
    near = cv2.dilate((a<0.6).astype(np.uint8),np.ones((15,15),np.uint8))>0
    zone = skin & near
    a2 = np.where(zone, ap, a)
    a2 = np.where(zone & (a2>0.96),1.0,a2)
    if sharp>0: a2 = np.where(zone, np.clip((a2-0.5)*sharp+0.5,0,1), a2)
    if blur>0: a2 = cv2.GaussianBlur(a2,(0,0),blur)
    # colore: dove il pixel è misto prende il colore pieno vicino
    ae = np.clip(a2,0.05,1)[...,None]
    un = np.clip((f-BG*(1-ae))/ae,0,255)
    wmix = np.clip((0.995-a2)/0.3,0,1)[...,None]
    col = np.where(zone[...,None], un*(1-wmix)+F*wmix, un)
    # fessure tra dita accostate: ombra calda della pelle, non blu scuro
    clear = cv2.dilate((a2 < 0.15).astype(np.uint8), np.ones((5,5),np.uint8)) > 0
    cr = zone & (b > g + 12) & (a2 > 0.35) & ~clear & crease
    shade = np.clip(r / np.maximum(F[...,0],1), 0.35, 1)[...,None]
    col = np.where(cr[...,None], F*shade, col)
    # bordo della pelle (2-3 px): sempre il colore pieno vicino, niente orlo scuro o violaceo
    rim = zone & (cv2.dilate((a2 < 0.5).astype(np.uint8), np.ones((5,5),np.uint8)) > 0)
    col = np.where(rim[...,None], F*np.clip(shade,0.85,1), col)
    col[...,2] = np.where(zone, np.minimum(col[...,2], F[...,2]*1.05), col[...,2])
    # tetto blu su tutto il soggetto
    col[...,2] = np.minimum(col[...,2], np.minimum(np.maximum(col[...,0],col[...,1])*1.02, col[...,1]+3))
    col = np.where((a2>0.999)[...,None]&~zone[...,None], np.where(True,col,f), col)
    return col, a2
