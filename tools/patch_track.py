"""Applica una correzione locale (differenza tra un master corretto e quello originale) in ogni fotogramma di una
clip, seguendo la mano con il flusso ottico. Serve per riparare un difetto presente nel master da cui la clip è
generata (per esempio un dito ritoccato male): la clip parte e finisce sul master, quindi la correzione si aggancia
al primo e all'ultimo fotogramma e segue la mano nel mezzo.

Uso:  python tools/patch_track.py sorgente_1080x1920.mp4 uscita.mp4 toppa.png maschera.png x0 y0
  toppa.png = ritaglio del master corretto (scala 1080x1920), maschera.png = zona da sostituire (bianco),
  (x0, y0) = angolo in alto a sinistra del ritaglio nel fotogramma della posa di riposo.
La toppa sostituisce i pixel nella maschera (bordo sfumato) e prende luce e colore del fotogramma, misurati su un
anello di pelle attorno alla zona.
Il movimento è stimato con similitudine (traslazione, rotazione, scala) su punti di pelle attorno alla zona,
in avanti dal primo fotogramma e all'indietro dall'ultimo; per ogni fotogramma vale la traccia più affidabile.
Se la mano gira (non si vede più il dorso) o il tracciamento cede, la correzione sfuma e si ferma.
--gap N: colma buchi del tracciamento fino a N fotogrammi interpolando la trasformazione.
--occl: non disegna dove qualcosa passa davanti (differenza dal fotogramma di riposo allineato).
--fill N: considera pelle anche i buchi più piccoli di N px nella pelle (per esempio un tatuaggio da
  sostituire), così la toppa li copre; senza, i pixel non di pelle (mano sopra, giacca) restano intatti.
Requisiti: ffmpeg, numpy, opencv-python.
"""
import subprocess, sys
import numpy as np, cv2

src, out, ppath, mpath = sys.argv[1:5]; X0, Y0 = int(sys.argv[5]), int(sys.argv[6])
OCCL = '--occl' in sys.argv
GAP = int(sys.argv[sys.argv.index('--gap') + 1]) if '--gap' in sys.argv else 0
FILL = int(sys.argv[sys.argv.index('--fill') + 1]) if '--fill' in sys.argv else 0
P = cv2.imread(ppath)[..., ::-1].astype(np.float32)
MK = cv2.imread(mpath, 0).astype(np.float32) / 255
h, w = P.shape[:2]
RING = cv2.dilate((MK > 0.5).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32) - (MK > 0.05)
W, H = 1080, 1920
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).copy()
F0 = {0: F[0].copy(), len(F) - 1: F[-1].copy()}
G = [cv2.cvtColor(f, cv2.COLOR_RGB2GRAY) for f in F]
n = len(F)
cx, cy = X0 + w / 2, Y0 + h / 2

def skin(fr):
    d = fr.astype(np.int16)
    return ((d[..., 0] - d[..., 2]) > 30) & (d[..., 0] > 90)

def run(order):
    Mc = np.eye(3); res = {order[0]: (Mc.copy(), 1.0)}
    for i, j in zip(order[:-1], order[1:]):
        c = Mc @ np.array([cx, cy, 1.0])
        gx, gy = np.meshgrid(np.arange(-48, 49, 6), np.arange(-48, 49, 6))
        pts = np.c_[gx.ravel() + c[0], gy.ravel() + c[1]].astype(np.float32)
        sk = skin(F[i]); ok = np.array([0 <= int(p[1]) < H and 0 <= int(p[0]) < W and sk[int(p[1]), int(p[0])] for p in pts])
        pts = pts[ok]
        if len(pts) < 15: break
        nxt, st, _ = cv2.calcOpticalFlowPyrLK(G[i], G[j], pts.reshape(-1, 1, 2), None, winSize=(25, 25), maxLevel=4)
        good = st.ravel() == 1
        if good.sum() < 15: break
        M, inl = cv2.estimateAffinePartial2D(pts[good], nxt.reshape(-1, 2)[good], method=cv2.RANSAC, ransacReprojThreshold=2.0)
        if M is None: break
        q = inl.mean()
        Mc = np.vstack([M, [0, 0, 1]]) @ Mc
        sc = np.sqrt(abs(np.linalg.det(Mc[:2, :2])))
        if q < 0.5 or not 0.8 < sc < 1.25: break
        res[j] = (Mc.copy(), q)
    return res

fw = run(list(range(n))); bw = run(list(range(n - 1, -1, -1)))
# 1) per ogni fotogramma: trasformazione e peso (quanto il dorso del dito è in vista)
plan = {}
for k in range(n):
    if k in fw and k in bw: Mc = fw[k][0] if k < n / 2 else bw[k][0]
    elif k in fw: Mc = fw[k][0]
    elif k in bw: Mc = bw[k][0]
    else: continue
    T = Mc[:2] @ np.array([[1, 0, X0], [0, 1, Y0], [0, 0, 1]], float)
    wm = cv2.warpAffine(MK, T, (W, H), flags=cv2.INTER_LINEAR)
    frac = skin(F[k])[wm > 0.5].mean() if (wm > 0.5).any() else 0
    plan[k] = (T, float(np.clip((frac - 0.75) / 0.2, 0, 1)))
# 1b) buchi brevi del tracciamento (mano che passa davanti, sfocatura): trasformazione interpolata tra i vicini
if GAP:
    ks = sorted(plan)
    for a_, b_ in zip(ks[:-1], ks[1:]):
        if 1 < b_ - a_ <= GAP + 1:
            Ta, Tb = plan[a_][0], plan[b_][0]
            for k in range(a_ + 1, b_):
                t = (k - a_) / (b_ - a_)
                plan[k] = ((1 - t) * Ta + t * Tb, min(plan[a_][1], plan[b_][1]))
# 2) niente scatti: il peso sale e scende al massimo di 1/3 per fotogramma
wt = np.array([plan[k][1] if k in plan else 0.0 for k in range(n)])
for _ in range(2):
    for k in range(1, n): wt[k] = min(wt[k], wt[k - 1] + 0.34)
    for k in range(n - 2, -1, -1): wt[k] = min(wt[k], wt[k + 1] + 0.34)
applied = []
for k in range(n):
    if wt[k] <= 0.01 or k not in plan: continue
    T = plan[k][0]
    pw = cv2.warpAffine(P, T, (W, H), flags=cv2.INTER_LINEAR)
    wm = cv2.warpAffine(MK, T, (W, H), flags=cv2.INTER_LINEAR)
    rg = (cv2.warpAffine(RING.clip(0, 1), T, (W, H), flags=cv2.INTER_NEAREST) > 0.5) & skin(F[k])
    if rg.sum() < 30: continue
    fr = F[k].astype(np.float32)
    gain = fr[rg].mean(0) / np.maximum(pw[rg].mean(0), 1)
    sk = skin(F[k]).astype(np.uint8)
    if OCCL:
        # ciò che passa davanti (l'altra mano) non c'era nel fotogramma di riferimento: lì la toppa non si disegna
        r = 0 if k < n / 2 else n - 1
        Tr = plan[r][0] if r in plan else T
        A = np.vstack([T, [0, 0, 1]]) @ np.linalg.inv(np.vstack([Tr, [0, 0, 1]]))
        ref = cv2.warpAffine(F0[r], A[:2], (W, H), flags=cv2.INTER_LINEAR)
        d = np.abs(F[k].astype(np.int16) - ref.astype(np.int16)).mean(2)
        occ = cv2.GaussianBlur(cv2.dilate((d > 26).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 2)
        sk = (sk * (occ < 0.5)).astype(np.uint8)
    if FILL: sk = cv2.morphologyEx(sk, cv2.MORPH_CLOSE, np.ones((FILL, FILL), np.uint8))
    a = (wt[k] * wm * cv2.GaussianBlur(sk.astype(np.float32), (0, 0), 1.0))[..., None]
    F[k] = np.clip(fr * (1 - a) + pw * gain * a, 0, 255).astype(np.uint8)
    applied.append(k)

enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                        '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
enc.stdin.write(F.tobytes()); enc.stdin.close(); enc.wait()
miss = [k for k in range(n) if k not in applied]
print(f'corretti {len(applied)}/{n} fotogrammi; esclusi: {miss[:6]}{"..." if len(miss) > 6 else ""} ({len(miss)})')
