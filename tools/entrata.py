import cv2,numpy as np,json,subprocess
def enc(frames,out):
    h,w=frames[0].shape[:2]
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r','24','-i','-','-c:v','libx264','-crf','10','-pix_fmt','yuv444p',out],stdin=subprocess.PIPE)
    for f in frames:p.stdin.write(f.tobytes())
    p.stdin.close();p.wait()
def head(f):
    d=f[...,0].astype(int)-np.maximum(f[...,1],f[...,2]);m=(d<80)
    ys,xs=np.where(m[:f.shape[0]//2])
    if len(ys)<150:return None
    y0=ys.min();return float(np.median(xs[ys<y0+40]))
def smooth(a,k=9):
    a=np.array(a,float);p=np.pad(a,k//2,mode='edge');return np.convolve(p,np.ones(k)/k,'valid')
# telefono
T=[cv2.imread('/tmp/g/en/d/%03d.png'%i) for i in range(193)]
pose=T[-1].astype(int);dd=[np.abs(f.astype(int)-pose).mean() for f in T]
end=next(i for i in range(100,193) if max(dd[i:])<1.6);end=min(192,end+4);print('tel fine',end,[round(x,1) for x in dd[130:193:6]])
hx=[head(f) for f in T[:end+1]];first=next(i for i,h in enumerate(hx) if h is not None)
hx=[hx[first] if h is None else h for h in hx];hx=smooth(hx)
fin=hx[-1];mx=max(hx[:80]);p=np.clip((hx-fin)/(mx-fin),0,1)
# p resta 1 finché non parte davvero a camminare
start=max(i for i in range(len(p)) if p[i]>.9);p[:start]=1
enc(T[:end+1],'entrata_tel.mp4')
tab={'tel':{'n':end+1,'p':[round(float(x),3) for x in p],'o':None}}
# computer
P=[cv2.imread('/tmp/g/en/dpc/%03d.png'%i) for i in range(193)]
pose=P[-1].astype(int);dd=[np.abs(f.astype(int)-pose).mean() for f in P]
end=next(i for i in range(100,193) if max(dd[i:])<1.0);end=min(192,end+4);print('pc fine',end,[round(x,1) for x in dd[130:193:6]])
hx=[head(f) for f in P[:end+1]];first=next(i for i,h in enumerate(hx) if h is not None)
hx=[hx[first] if h is None else h for h in hx];hx=smooth(hx)
print('pc testa',[int(x) for x in hx[::10]])
o=np.clip(hx-hx[-1],0,330);o=np.round(smooth(o,7)).astype(int);o=np.clip(o,0,330)
st=max(i for i in range(len(o)) if o[i]>=328);o[:st]=330
L=982;out=[]
for i,f in enumerate(P[:end+1]):
    c=f[:,L+o[i]:L+o[i]+608];out.append(cv2.resize(c,(720,1280),interpolation=cv2.INTER_CUBIC))
enc(out,'entrata_pc.mp4')
tab['pc']={'n':end+1,'p':[round(float(x)/330,3) for x in o],'o':[round(float(x)*720/608,1) for x in o]}
json.dump(tab,open('tab.json','w'));print(tab['tel']['p'][::8]);print(tab['pc']['o'][::8])
