"""Fotogramma guida del saluto V5: mignolo alla stessa leggera distanza delle altre dita (fessura portata a ~3,5 px
come tra anulare-medio e medio-indice, spostamento riga per riga) e bordo della mano ripulito
(scontorno e ricomposizione su blu piatto solo nella zona della mano).
Uso: python tools/guida_saluto.py posa-saluto.png uscita.png"""
import numpy as np, cv2, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from key5_frame import key5
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGB')).astype(np.float32)
H, W = im.shape[:2]
r, g, b = im[..., 0], im[..., 1], im[..., 2]
bg = (b - np.maximum(r, g)) > 40
# fessura mignolo-anulare misurata sulla posa: ~8 px fino a y=512, poi si stringe a 3 px (y=542) e si chiude a y=550
ys = np.arange(H)
gap = np.interp(ys, [455, 512, 524, 542, 552, 566], [8, 8, 5, 3, 1.5, 0])
GAP = float(sys.argv[3]) if len(sys.argv) > 3 else 3.5   # fessura voluta: come tra anulare-medio e medio-indice (3-4 px)
shift = np.maximum(gap - GAP, 0) * np.clip((ys - 450) / 6, 0, 1)
# bordo sinistro dell'anulare, riga per riga (primo pixel di pelle dopo la fessura)
ring = np.full(H, 223.0)
for y in range(470, 552):
    xs = np.where(bg[y, 205:235])[0]
    if len(xs):
        after = np.where(~bg[y, 205 + xs.min():236])[0]
        if len(after): ring[y] = 205 + xs.min() + after[0]
ring = np.where(ys < 470, ring[470], ring)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
wx = (xx < ring[:, None] - 0.5).astype(np.float32) * np.clip((xx - 170) / 12, 0, 1)
wx = cv2.GaussianBlur(wx, (0, 0), 0.7) * (xx < ring[:, None] + 1)
mapx = (xx - shift[:, None] * wx).astype(np.float32)
warp = cv2.remap(im, mapx, yy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
# eventuali fessure residue tra mignolo e anulare: riempite con la pelle vicina
wb = (warp[..., 2] - np.maximum(warp[..., 0], warp[..., 1])) > 20
sk = (~wb).astype(np.uint8)
cl = cv2.morphologyEx(sk, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
hole = ((cl > 0) & wb).astype(np.uint8)
hole[:482] = 0; hole[566:] = 0; hole[:, :200] = 0; hole[:, 232:] = 0
if False and hole.any():   # la fessura leggera va tenuta
    warp = cv2.inpaint(warp.clip(0, 255).astype(np.uint8), cv2.dilate(hole, np.ones((3, 3), np.uint8)), 3, cv2.INPAINT_TELEA).astype(np.float32)
col, a = key5(warp.astype(np.uint8), sharp=2.2, crease=False, blur=0.45)
bgm = (warp[..., 2] - np.maximum(warp[..., 0], warp[..., 1])) > 150
bgc = np.median(warp[400:600, 180:200][bgm[400:600, 180:200]], axis=0)
comp = col * a[..., None] + bgc * (1 - a[..., None])
z = np.zeros((H, W), np.float32); z[405:595, 182:345] = 1
z = cv2.GaussianBlur(z, (0, 0), 5)
res = warp * (1 - z[..., None]) + comp * z[..., None]
# nessun pixel violaceo dentro la mano (residui nelle pieghe)
inside = (a > 0.6) & (z > 0.5)
res[..., 2] = np.where(inside, np.minimum(res[..., 2], res[..., 1] + 3), res[..., 2])
Image.fromarray(res.clip(0, 255).astype(np.uint8)).save(out)

