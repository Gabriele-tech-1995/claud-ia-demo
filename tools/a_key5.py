"""Direction A: chroma-key the Kling clips (flat blue #0047FF-ish background)
into 'stacked alpha' H.264 MP4: colour on top, matte (greyscale) below.
Played back through a tiny WebGL shader (works on every browser incl. iOS Safari).
Also writes the first frame as a transparent WebP poster.
Usage: python tools/a_key.py in.mp4 out_basename [width=720] [crf=16]

Qualità (v2): denoise temporale leggero sul sorgente (toglie la grana di compressione di Kling),
colore dei bordi ricostruito dai pixel pieni vicini (niente alone verde/blu sui capelli), crf 16.
v3: tetto del blu anche rispetto al verde (niente bordo viola sulle dita mosse).
v5: bordi della pelle rifatti (mani in movimento): sfondo blu stimato localmente, alpha per proiezione tra sfondo
    e pelle piena vicina su una fascia più larga, bordo di 2 px sempre col colore pieno della pelle (niente orlo scuro,
    lilla o puntinato), fessure tra le dita semitrasparenti col colore della pelle invece che righe blu scure, niente stretta
    (choke) sulla pelle. Capelli, abito e accessori come v4. Decodifica con crominanza a piena risoluzione.
v4: sui bordi della pelle (dita mosse) l'alpha si stima proiettando il pixel sul segmento tra il blu dello sfondo
    e il colore pieno della pelle vicina (matting a colori noti): i pixel misti pelle+blu diventano semitrasparenti
    con il colore vero della pelle, invece che opachi e lilla. Niente sfocatura, erosione o desaturazione;
    capelli, abito e accessori invariati.   (pip install -r tools/requirements.txt; needs ffmpeg)
"""
import subprocess, sys
import numpy as np
from PIL import Image
import cv2

src, out = sys.argv[1], sys.argv[2]
OW = int(sys.argv[3]) if len(sys.argv) > 3 else 720
CRF = sys.argv[4] if len(sys.argv) > 4 else '16'

probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                        'stream=width,height,r_frame_rate', '-of', 'csv=p=0', src],
                       capture_output=True, text=True).stdout.strip().split(',')
W, H = int(probe[0]), int(probe[1])
fps = probe[2]
OH = round(H * OW / W / 2) * 2

dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-sws_flags', 'spline+accurate_rnd+full_chroma_int', '-vf', 'hqdn3d=0:0:3:3',
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                        '-s', f'{OW}x{OH * 2}', '-r', fps, '-i', '-',
                        '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-pix_fmt', 'yuv420p',
                        '-profile:v', 'high', '-movflags', '+faststart', '-an', out + '.mp4'],
                       stdin=subprocess.PIPE)

def key(f):
    f = f.astype(np.float32)
    raw = f.copy()
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    spill = b - np.maximum(r, g)              # background: ~190; skin/hair/dress: < 0
    a = 1.0 - np.clip((spill - 25.0) / (130.0 - 25.0), 0, 1)
    # despill: blue cannot exceed max(r,g) on the subject
    # (v3) il tetto è anche sul verde: su pelle rosata max(r,g) = r lasciava passare il blu nei bordi mossi
    #      (dita in movimento) e il bordo diventava viola. Nel personaggio il blu non supera mai di molto il verde.
    cap = np.minimum(np.maximum(r, g) * 1.02, g + 3)
    f[..., 2] = np.minimum(b, cap)
    # un-premultiply the blue background out of edge pixels
    bg = np.array([0, 67, 250], np.float32)
    ae = np.clip(a, 0.05, 1)[..., None]
    rgbc = np.clip((f - bg * (1 - ae)) / ae, 0, 255)
    rgbc = np.where((a > 0.98)[..., None], f, rgbc)
    rgbc[..., 2] = np.minimum(rgbc[..., 2], np.minimum(np.maximum(rgbc[..., 0], rgbc[..., 1]) * 1.02, rgbc[..., 1] + 3))
    return skin_edges(raw, rgbc, a, bg)

SKIN = None
def skin_edges(raw, rgbc, a, bg):
    """(v5) pelle: vedi docstring. Restituisce colore, alpha e la zona pelle (per non applicare la stretta lì)."""
    global SKIN
    f = raw; r, g, b = f[..., 0], f[..., 1], f[..., 2]
    spill = b - np.maximum(r, g)
    sbg = (spill > 150).astype(np.float32)
    sm = cv2.resize(sbg, None, fx=.125, fy=.125, interpolation=cv2.INTER_AREA)
    fs = cv2.resize(f * sbg[..., None], None, fx=.125, fy=.125, interpolation=cv2.INTER_AREA)
    BG = None
    for s_ in (2, 6, 20):
        w = cv2.GaussianBlur(sm, (0, 0), s_) + 1e-6
        est = np.dstack([cv2.GaussianBlur(fs[..., i], (0, 0), s_) / w for i in range(3)])
        if BG is None: BG = est.copy(); ok = w > 0.05
        else: BG = np.where(ok[..., None], BG, est); ok = ok | (w > 0.02)
    BG = cv2.resize(BG, (f.shape[1], f.shape[0]), interpolation=cv2.INTER_LINEAR)
    # colore pieno: solo pixel sicuri e non bluastri (le pieghe viola tra le dita non devono sporcare la pelle di riferimento)
    sure = cv2.erode(((a > 0.999) & (b <= g + 10)).astype(np.uint8), np.ones((7, 7), np.uint8)).astype(np.float32)
    den = cv2.GaussianBlur(sure, (0, 0), 3); F = cv2.GaussianBlur(f * sure[..., None], (0, 0), 3) / np.maximum(den[..., None], 1e-4)
    den2 = cv2.GaussianBlur(sure, (0, 0), 10); F2 = cv2.GaussianBlur(f * sure[..., None], (0, 0), 10) / np.maximum(den2[..., None], 1e-4)
    F = np.where((den < 0.08)[..., None], F2, F)
    d = F - BG
    ap = np.clip(((f - BG) * d).sum(-1) / np.maximum((d * d).sum(-1), 1), 0, 1)
    skin = (F[..., 0] > 110) & (F[..., 0] > F[..., 1] + 20) & (F[..., 1] > F[..., 2] - 15) & (np.maximum(den, den2) > 0.01)
    near = cv2.dilate((a < 0.6).astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
    zone = skin & (near | (b > g + 20))   # anche le fessure scure e bluastre dentro la mano
    a2 = np.where(zone, ap, a)
    a2 = np.where(zone & (a2 > 0.96), 1.0, a2)
    ae = np.clip(a2, 0.05, 1)[..., None]
    un = np.clip((f - BG * (1 - ae)) / ae, 0, 255)
    wmix = np.clip((0.995 - a2) / 0.3, 0, 1)[..., None]
    col = np.where(zone[..., None], un * (1 - wmix) + F * wmix, rgbc)
    clear = cv2.dilate((a2 < 0.15).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    shade = np.clip(r / np.maximum(F[..., 0], 1), 0.35, 1)[..., None]
    # fessure tra le dita: pixel misti pelle+blu diventano semitrasparenti col colore della pelle (niente righe scure)
    cr = zone & (b > g + 12) & ~clear
    col = np.where(cr[..., None], F, col)
    rim = zone & (cv2.dilate((a2 < 0.5).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    col = np.where(rim[..., None], F, col)
    col[..., 2] = np.where(zone, np.minimum(col[..., 2], F[..., 2] * 1.05), col[..., 2])
    SKIN = cv2.dilate(zone.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    return col, a2

n = 0
fs = W * H * 3
import cv2
while True:
    buf = dec.stdout.read(fs)
    if len(buf) < fs:
        break
    frame = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    rgbc, a = key(frame)
    a = np.where(SKIN, cv2.GaussianBlur(a, (0, 0), 0.6), cv2.GaussianBlur(a, (0, 0), 0.8))
    a = np.where(SKIN, a, np.clip((a - 0.10) / 0.90, 0, 1))   # stretta solo fuori dalla pelle (capelli)
    # (v5) buchi piccoli chiusi dentro la mano (dove due dita si toccano): pelle in ombra, non sfondo
    nl, lab, st, _ = cv2.connectedComponentsWithStats((a < 0.92).astype(np.uint8), 8)
    if nl > 2:
        fr = frame.astype(np.float32)
        skinpx = (fr[..., 0] > 120) & (fr[..., 0] > fr[..., 1] + 20) & (fr[..., 2] <= fr[..., 1] + 10)
        holes = np.zeros(a.shape, np.uint8)
        for k in range(1, nl):
            x, y, w_, h_, ar = st[k]
            if ar > 150 or x == 0 or y == 0 or x + w_ >= W or y + h_ >= H: continue
            m = (lab[max(0, y - 4):y + h_ + 4, max(0, x - 4):x + w_ + 4] == k).astype(np.uint8)
            ring = cv2.dilate(m, np.ones((5, 5), np.uint8)) - m
            sp = skinpx[max(0, y - 4):y + h_ + 4, max(0, x - 4):x + w_ + 4][ring > 0]
            if sp.size and sp.mean() > 0.85:
                holes[max(0, y - 4):y + h_ + 4, max(0, x - 4):x + w_ + 4] |= m
        if holes.any():
            hd = cv2.dilate(holes, np.ones((5, 5), np.uint8))
            rgbc = cv2.inpaint(np.clip(rgbc, 0, 255).astype(np.uint8), hd, 3, cv2.INPAINT_TELEA).astype(np.float32)
            a = np.where(hd > 0, 1.0, a)
    # edge decontamination: semi-transparent pixels take the colour of nearby solid pixels
    solid = (a > 0.99).astype(np.float32)
    num = cv2.GaussianBlur(rgbc * solid[..., None], (0, 0), 3.0)
    den = cv2.GaussianBlur(solid, (0, 0), 3.0)[..., None]
    fill = num / np.maximum(den, 1e-4)
    w = np.where((den > 0.02) & ~SKIN[..., None], np.clip((0.99 - a) / 0.35, 0, 1)[..., None], 0)
    rgbc = rgbc * (1 - w) + fill * w
    rgbc[..., 2] = np.minimum(rgbc[..., 2], rgbc[..., 1] + 3)   # tetto finale del blu, dopo la ricostruzione dei bordi
    rgbc = rgbc * a[..., None]   # premultiplied colour, matte below
    rgbc = cv2.resize(rgbc, (OW, OH), interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, (OW, OH), interpolation=cv2.INTER_AREA)
    m = (a * 255 + 0.5).astype(np.uint8)
    stacked = np.vstack([rgbc.astype(np.uint8), np.dstack([m, m, m])])
    enc.stdin.write(stacked.tobytes())
    if n == 0:
        poster = np.dstack([np.clip(rgbc / np.maximum(a[..., None], 1e-3), 0, 255).astype(np.uint8), m])
        Image.fromarray(poster, 'RGBA').save(out + '_poster.webp', quality=90, method=6)
    n += 1
enc.stdin.close(); enc.wait(); dec.wait()
print(out, n, 'frames', f'{OW}x{OH}')
