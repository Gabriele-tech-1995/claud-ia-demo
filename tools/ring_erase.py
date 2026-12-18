"""Cancella un piccolo dettaglio inventato dal modello video (per esempio un anello sulla mano sbagliata)
seguendolo nel movimento: lo si indica in UN fotogramma, il programma lo insegue avanti e indietro con il
flusso ottico (traslazione + rotazione della mano) e in ogni fotogramma lo copre ricostruendo la pelle.

Uso:  python tools/ring_erase.py sorgente.mp4 uscita.mp4 fotogramma x y [larghezza=26] [altezza=8] [angolo=0] [--range da a] [--log]
  --tutto = copre tutta l'ellisse, anche i pixel che non sembrano pelle (anello chiaro, ombra scura)
  --range da a = tratta solo questi fotogrammi (quelli in cui il dettaglio è visibile); --log stampa la traccia
  fotogramma, (x, y) = dove il dettaglio si vede bene (numerazione da 0, pixel del sorgente 1080x1920)
  larghezza, altezza, angolo = ellisse da coprire (gradi, antiorario come in OpenCV)
Copre solo dove sotto c'è pelle (mai fondo o abito) e si ferma quando la mano esce o il tracciamento cede.
Stampa i fotogrammi trattati. Requisiti: ffmpeg, numpy, opencv-python.
"""
import subprocess, sys
import numpy as np, cv2

src, out = sys.argv[1:3]
pos = [v for v in sys.argv[3:] if not v.startswith('--')]
if '--range' in sys.argv:
    r = sys.argv.index('--range'); pos = [v for k, v in enumerate(sys.argv[3:], 3) if not v.startswith('--') and k not in (r + 1, r + 2)]
K = int(pos[0]); x0, y0 = float(pos[1]), float(pos[2])
EW = float(pos[3]) if len(pos) > 3 else 26
EH = float(pos[4]) if len(pos) > 4 else 8
A0 = float(pos[5]) if len(pos) > 5 else 0
W, H = 1080, 1920
ALL = '--tutto' in sys.argv
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).copy()
G = [cv2.cvtColor(f, cv2.COLOR_RGB2GRAY) for f in F]
n = len(F)

def skin(fr):
    d = fr.astype(np.int16)
    return ((d[..., 0] - d[..., 2]) > 30) & (d[..., 0] > 90)

track = {K: (x0, y0, A0)}
for direction in (1, -1):
    x, y, a = x0, y0, A0
    i = K
    while 0 <= i + direction < n:
        j = i + direction
        gx, gy = np.meshgrid(np.arange(-36, 37, 6), np.arange(-36, 37, 6))
        pts = np.c_[gx.ravel() + x, gy.ravel() + y].astype(np.float32)
        sk = skin(F[i])
        keep = [sk[int(p[1]), int(p[0])] if 0 <= int(p[1]) < H and 0 <= int(p[0]) < W else False for p in pts]
        pts = pts[np.array(keep)]
        if len(pts) < 12: break
        nxt, st, err = cv2.calcOpticalFlowPyrLK(G[i], G[j], pts.reshape(-1, 1, 2), None, winSize=(25, 25), maxLevel=4)
        good = st.ravel() == 1
        if good.sum() < 12: break
        M, inl = cv2.estimateAffinePartial2D(pts[good], nxt.reshape(-1, 2)[good], method=cv2.RANSAC, ransacReprojThreshold=2.0)
        if M is None: break
        x, y = M @ np.array([x, y, 1.0])
        a -= np.degrees(np.arctan2(M[1, 0], M[0, 0]))
        if not skin(F[j])[int(y), int(x)]: break
        track[j] = (float(x), float(y), float(a))
        i = j

done = []
if '--log' in sys.argv:
    for j in sorted(track): print(j, [round(v, 1) for v in track[j]])
LO = int(sys.argv[sys.argv.index('--range') + 1]) if '--range' in sys.argv else 0
HI = int(sys.argv[sys.argv.index('--range') + 2]) if '--range' in sys.argv else n - 1
for j, (x, y, a) in sorted(track.items()):
    if not LO <= j <= HI: continue
    m = np.zeros((H, W), np.uint8)
    cv2.ellipse(m, ((x, y), (EW, EH), a), 255, -1)
    sk = skin(F[j])
    if (sk[m > 0]).mean() < (0.45 if ALL else 0.7): continue   # sotto non c'è (quasi) solo pelle: non si tocca
    if not ALL: m[~sk] = 0                          # --tutto: copre l'intera ellisse (anello chiaro o con ombra, non color pelle)
    y1, y2, x1, x2 = int(y) - 40, int(y) + 40, int(x) - 40, int(x) + 40
    reg = F[j][y1:y2, x1:x2]
    patch = cv2.inpaint(reg, m[y1:y2, x1:x2], 3, cv2.INPAINT_TELEA).astype(np.float32)
    soft = cv2.GaussianBlur(m[y1:y2, x1:x2].astype(np.float32) / 255, (0, 0), 1.0)[..., None]
    F[j][y1:y2, x1:x2] = np.clip(reg * (1 - soft) + cv2.GaussianBlur(patch, (0, 0), 0.7) * soft, 0, 255).astype(np.uint8)
    done.append(j)

enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                        '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
enc.stdin.write(F.tobytes()); enc.stdin.close(); enc.wait()
print(f'tracciato {min(track)}–{max(track)}, coperto in {len(done)} fotogrammi: {done[0] if done else "-"}–{done[-1] if done else "-"}')
