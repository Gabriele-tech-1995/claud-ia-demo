import cv2,numpy as np,mediapipe as mp,sys
from mediapipe.tasks import python as P
from mediapipe.tasks.python import vision as V
fl=V.FaceLandmarker.create_from_options(V.FaceLandmarkerOptions(base_options=P.BaseOptions(model_asset_path='/tmp/v/fl.task'),num_faces=1))
K=float(sys.argv[1]) if len(sys.argv)>1 else .35
v=cv2.VideoCapture('en6.mp4');i=0;log=[]
while 1:
    ok,f=v.read()
    if not ok:break
    out=f
    # ritaglio testa ingrandito per aiutare il rilevamento
    d=f[...,0].astype(int)-np.maximum(f[...,1],f[...,2]);m=(d<80);ys,xs=np.where(m[:520])
    if len(ys)>300:
        y0=ys.min();xx=xs[ys<y0+60];cx=int(np.median(xx));x0=max(0,min(720-240,cx-120));y1=max(0,y0-30)
        c=f[y1:y1+240,x0:x0+240];S=3
        big=cv2.resize(c,None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC)
        r=fl.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(big[...,::-1])))
        if r.face_landmarks:
            L=np.array([[p.x*big.shape[1]/S+x0,p.y*big.shape[0]/S+y1] for p in r.face_landmarks[0]])
            up,lo,a,b=L[13],L[14],L[61],L[291]
            op=np.linalg.norm(lo-up);w=np.linalg.norm(b-a)
            log.append((i,op,w))
            if op>1.5:
                ax=(b-a)/w;n=np.array([-ax[1],ax[0]])
                if np.dot(n,lo-up)<0:n=-n
                sh=min(K*op,3.0)
                H,W=f.shape[:2];X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
                u=(X-up[0])*ax[0]+(Y-up[1])*ax[1];t=(X-up[0])*n[0]+(Y-up[1])*n[1]
                # peso: pieno sul bordo del labbro, sfuma sopra (labbro) e subito sotto (denti)
                wt=np.where(t<0,np.exp(-(t/(1.6*op+2))**2),np.clip(1-t/(sh+.01),0,1))*np.exp(-(u/(.42*w))**4)
                mx=(X-n[0]*sh*wt).astype(np.float32);my=(Y-n[1]*sh*wt).astype(np.float32)
                out=cv2.remap(f,mx,my,cv2.INTER_CUBIC)
    cv2.imwrite('d/%03d.png'%i,out);i+=1
print(i,len(log),[ (a,round(b,1),round(c,1)) for a,b,c in log[::10]])
