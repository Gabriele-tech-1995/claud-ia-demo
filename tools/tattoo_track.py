"""Tatuaggio sull'anulare destro: toglie quello disegnato dal modello video e applica in ogni fotogramma
lo stesso tatuaggio ricavato dalla foto di riferimento, sul dito giusto.

Uso:  python tools/tattoo_track.py sorgente.mp4 uscita.mp4 rapporto_tatuaggio.png x y dx dy [scala] [angolo]
  (x, y)   = centro del tatuaggio disegnato dal modello nel PRIMO fotogramma (pixel del sorgente 1080x1920)
  (dx, dy) = spostamento dal dito sbagliato all'anulare, misurato sulla posa di riposo
  angolo   = rotazione in gradi (antioraria) per allineare il tatuaggio all'asse del dito
  scala    = dimensione del nuovo tatuaggio rispetto a quello del modello (predefinita 1.0)
rapporto_tatuaggio.png: per ogni pixel, colore del tatuaggio diviso il colore della pelle intorno, x200
(ricavato dalla foto di riferimento, che NON entra nel repository). Applicato per moltiplicazione, il
tatuaggio conserva luci e ombre del dito.
Il tatuaggio del modello è una macchia grigio-blu su pelle rosata: la si cerca a ogni fotogramma vicino alla
posizione precedente, diventa la «traccia» del dito e viene cancellata (inpainting con luminosità riportata a quella della pelle).
Se non si vede (mano girata o in movimento) non si applica nulla.
Requisiti: ffmpeg, numpy, opencv-python, Pillow.
"""
import subprocess, sys
import numpy as np, cv2
from PIL import Image

src, out, ratio_png = sys.argv[1:4]
x0, y0, dx, dy = (float(v) for v in sys.argv[4:8])
scale = float(sys.argv[8]) if len(sys.argv) > 8 else 1.0
ANGLE = float(sys.argv[9]) if len(sys.argv) > 9 else 0.0
FINGER = float(sys.argv[10]) if len(sys.argv) > 10 else 24.0   # direzione del dito verso la punta (gradi, y in giù)
SHIFT = float(sys.argv[11]) if len(sys.argv) > 11 else 20.0    # di quanto risalire lungo il dito per la pelle di ricambio   # rotazione (gradi, antioraria) per allineare il tatuaggio al dito
W, H = 1080, 1920
RATIO = np.asarray(Image.open(ratio_png).convert('RGB'), np.float32) / 200.0
RATIO = RATIO * 0.55 + RATIO.mean(2, keepdims=True) * 0.45   # meno blu: inchiostro grigio-blu come nel resto della mano

dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                        '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
px, py = x0, y0
SEEN = []; seen = n = 0; R = 34
miss = 0; area0 = None; prev_gray = None
import os; DEBUG = bool(os.environ.get('TT_DEBUG'))
INK_RB = int(os.environ.get('TT_INK_RB', '28'))   # soglia R-B dell'inchiostro (52 per il master, più chiaro)
ell = None   # ultima ellisse vista (assi, angolo), riusata per stabilità
while True:
    b = dec.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    f = np.frombuffer(b, np.uint8).reshape(H, W, 3).copy()
    n += 1
    gray = cv2.cvtColor(f, cv2.COLOR_RGB2GRAY)
    flow_ok = False
    if prev_gray is not None and miss == 0:
        # previsione col flusso ottico: la mano può muoversi di decine di pixel tra due fotogrammi
        gx, gy = np.meshgrid(np.arange(-24, 25, 8), np.arange(-24, 25, 8))
        pts = np.c_[gx.ravel() + px, gy.ravel() + py].astype(np.float32).reshape(-1, 1, 2)
        nxt, stt, _ = cv2.calcOpticalFlowPyrLK(prev_gray, gray, pts, None, winSize=(31, 31), maxLevel=4)
        good = stt.ravel() == 1
        if good.sum() >= 8:
            dmv = np.median((nxt - pts).reshape(-1, 2)[good], 0)
            px, py = px + float(dmv[0]), py + float(dmv[1]); flow_ok = True
    prev_gray = gray
    R = 34 if miss <= 3 else 90   # dopo qualche fotogramma perso si cerca in un'area più ampia
    xa, ya = int(px) - R, int(py) - R
    win = f[ya:ya + 2 * R, xa:xa + 2 * R].astype(np.int32)
    r, g, bl = win[..., 0], win[..., 1], win[..., 2]
    ink = ((r - bl) < INK_RB) & (r > 55) & (r < 200) & (g <= r + 8) & ((bl - np.maximum(r, g)) < 25)
    ink = cv2.morphologyEx(ink.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    k, lab, st, cen = cv2.connectedComponentsWithStats(ink)
    best = None
    if k > 1:
        i = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        ai = st[i, cv2.CC_STAT_AREA]
        jump = np.hypot(cen[i][0] + xa - px, cen[i][1] + ya - py)
        ok_area = ai >= 35 and (area0 is None or 0.4 * area0 <= ai <= 2.5 * area0)
        bm = (lab == i).astype(np.uint8)
        ringb = cv2.dilate(bm, np.ones((11, 11), np.uint8)) - cv2.dilate(bm, np.ones((3, 3), np.uint8))
        on_skin = ringb.any() and np.mean((r - win[..., 2])[ringb > 0] > 35) > 0.7   # macchia circondata da pelle
        if ok_area and on_skin and (jump <= 14 or miss > 3): best = i
        elif flow_ok and ai >= 15 and jump <= 12: best = i   # mano in movimento (sfocata): ci si fida della previsione
        elif miss == 0 and area0 is not None and ai >= 15 and jump <= 8: best = i   # stessa macchia appena vista, solo più piccola in questo fotogramma
        elif DEBUG: print('scartata', n, int(ai), round(float(jump), 1), bool(on_skin))
    if best is None:
        miss += 1
        if miss > 3: px, py = x0, y0   # mano fuori posto: si torna a cercare sulla posa di riposo
    else:
        miss = 0
        if area0 is None: area0 = st[best, cv2.CC_STAT_AREA]
    if best is not None:
        seen += 1
        cx, cy = cen[best][0] + xa, cen[best][1] + ya
        cnts, _ = cv2.findContours((lab == best).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cnt = max(cnts, key=cv2.contourArea)
        if len(cnt) >= 5:
            (_, _), (ea, eb), ang = cv2.fitEllipse(cnt)
            e = np.array([ea, eb, ang], np.float32)
            ell = e if ell is None else ell * 0.7 + e * 0.3
        ea, eb, ang = ell
        # 1) cancella il tatuaggio sul dito sbagliato: la macchia (allargata di 3 px) viene riempita con una
        #    superficie liscia stimata dalla pelle intorno (piano per canale) più la grana della pelle
        # macchia completa: pixel «poco rosati» (R-B < 64, anche il bordo scuro) dentro l'ellisse raddoppiata
        wi = f[ya:ya + 2 * R, xa:xa + 2 * R].astype(np.int32)
        zone = np.zeros((2 * R, 2 * R), np.uint8)
        cv2.ellipse(zone, ((cx - xa, cy - ya), (ea * 2.0 + 6, eb * 1.8 + 6), ang), 1, -1)
        loose = (((wi[..., 0] - wi[..., 2]) < 64) & (zone > 0)).astype(np.uint8)
        kk, ll, ss, _ = cv2.connectedComponentsWithStats(loose)
        core = ll[int(round(cy - ya)), int(round(cx - xa))]
        blob = (ll == core).astype(np.uint8) if core > 0 else (lab == best).astype(np.uint8)
        blob = cv2.morphologyEx(blob, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        mloc = cv2.dilate(blob, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
        # riempimento dai bordi (inpainting) sulla sola macchia; la luminosità del riempimento viene portata a
        # quella della pelle chiara intorno (le pieghe scure tra le dita non devono «colare» dentro)
        big = np.zeros((H, W), np.uint8); big[ya:ya + 2 * R, xa:xa + 2 * R] = mloc * 255
        y1, y2, x1, x2 = ya - 20, ya + 2 * R + 20, xa - 20, xa + 2 * R + 20
        dst = f[y1:y2, x1:x2]
        hard = big[y1:y2, x1:x2]
        patch = cv2.inpaint(dst, hard, 4, cv2.INPAINT_TELEA).astype(np.float32)
        ringm = (cv2.dilate(hard, np.ones((9, 9), np.uint8)) > 0) & (hard == 0)
        d32 = dst.astype(np.float32)
        skin_ring = ringm & ((d32[..., 0] - d32[..., 2]) > 72) & (d32[..., 0] > 150)
        if skin_ring.sum() > 15:
            gain = np.clip(np.median(d32[skin_ring].mean(1)) / max(float(patch[hard > 0].mean()), 1.0), 1.0, 1.15)
            patch = patch * gain   # stesso guadagno sui tre canali: niente viraggio di colore
        grain = cv2.GaussianBlur(np.random.default_rng(n).normal(0, 1, patch.shape[:2]).astype(np.float32), (0, 0), 0.8)
        patch = cv2.GaussianBlur(patch, (0, 0), 1.0) + grain[..., None] * 2.0
        soft = cv2.GaussianBlur(hard.astype(np.float32) / 255, (0, 0), 1.6)[..., None]
        f[y1:y2, x1:x2] = np.clip(d32 * (1 - soft) + patch * soft, 0, 255).astype(np.uint8)
        if scale <= 0: px, py = cx, cy; enc.stdin.write(f.tobytes()); continue
        # 2) applica il tatuaggio della foto sull'anulare (moltiplicazione: conserva le ombre del dito)
        d = np.sqrt(float(mloc.sum()) / 0.785) * scale   # grande quanto la macchia cancellata
        tw, th = max(8, int(round(d * 0.95))), max(9, int(round(d * 1.15)))
        a = cv2.resize(RATIO, (tw, th), interpolation=cv2.INTER_AREA)
        S = int(np.ceil(np.hypot(tw, th))) + 2
        M = cv2.getRotationMatrix2D((tw / 2, th / 2), ANGLE, 1.0)
        M[0, 2] += (S - tw) / 2; M[1, 2] += (S - th) / 2
        a = cv2.warpAffine(a, M, (S, S), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(1, 1, 1))
        tx, ty = int(round(cx + dx - S / 2)), int(round(cy + dy - S / 2))
        reg = f[ty:ty + S, tx:tx + S].astype(np.float32)
        skin = np.clip(((reg[..., 0] - reg[..., 2]) - 20) / 15, 0, 1)[..., None]   # solo su pelle
        mul = 1 + (a - 1) * skin
        f[ty:ty + S, tx:tx + S] = np.clip(reg * mul, 0, 255).astype(np.uint8)
        px, py = cx, cy
        if n == 1: print('macchia', st[best, cv2.CC_STAT_AREA], 'cancellata', int(mloc.sum()), 'ellisse', [round(float(v), 1) for v in ell], 'tatuaggio', tw, th)
    if best is not None: SEEN.append(n)
    enc.stdin.write(f.tobytes())
enc.stdin.close(); enc.wait()
print(f'fotogrammi {n}, tatuaggio visibile e corretto in {seen}; ultima posizione {px:.0f},{py:.0f}')
print('fotogrammi senza tatuaggio:', [i for i in range(1, n + 1) if i not in SEEN])
