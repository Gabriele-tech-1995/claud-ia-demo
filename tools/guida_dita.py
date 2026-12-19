"""Guida saluto V5, passo 2: apre una fessura leggera e uniforme tra anulare-medio e medio-indice
(nella guida erano a contatto per quasi tutta la lunghezza). Anulare e mignolo scorrono a sinistra,
indice a destra, medio fermo; la fessura si chiude alla base delle dita. Poi bordo ripulito come in guida_saluto.
Uso: python tools/guida_dita.py guida-v5.png uscita.png [fessura_px=3]"""
import numpy as np, cv2, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from key5_frame import key5
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
G = float(sys.argv[3]) if len(sys.argv) > 3 else 3.0
im = np.array(Image.open(src).convert('RGB')).astype(np.float32)
H, W = im.shape[:2]
L = im.sum(2)
ys = np.arange(H)
# linee di contatto (minimo di luminosità) cercate vicino alle colonne misurate: anulare|medio ~247, medio|indice ~274
def crease(x0, y0, y1):
    c = np.full(H, float(x0))
    for y in range(y0, y1):
        seg = L[y, x0 - 4:x0 + 5]
        c[y] = x0 - 4 + int(np.argmin(seg))
    c[y0:y1] = cv2.GaussianBlur(c[y0:y1].reshape(-1, 1), (1, 0), 2).ravel()
    c[:y0] = c[y0]; c[y1:] = c[y1 - 1]
    return c
c1 = crease(247, 440, 536)
c2 = crease(274, 440, 536)
g = G * np.clip((532 - ys) / 26, 0, 1) * np.clip((ys - 400) / 10, 0, 1)   # fessura piena fino a y~506, chiusa a 532
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
half = (g / 2)[:, None]
mapx = xx.copy()
left = xx < c1[:, None]
right = xx > c2[:, None]
# zona interessata: solo le dita (y 400-540) e x 150-330, raccordo morbido ai lati
zone = ((yy >= 400) & (yy <= 540) & (xx >= 150) & (xx <= 330)).astype(np.float32)
mapx = np.where(left, xx + half * np.clip((xx - 150) / 15, 0, 1), mapx)          # anulare e mignolo a sinistra
mapx = np.where(right, xx - half * np.clip((330 - xx) / 12, 0, 1), mapx)          # indice a destra (si annulla prima del pollice)
mapx = (xx * (1 - zone) + mapx * zone).astype(np.float32)
warp = cv2.remap(im, mapx, yy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
# le fessure aperte diventano sfondo blu (compresa la linea scura di contatto)
bgm = (im[..., 2] - np.maximum(im[..., 0], im[..., 1])) > 150
bgc = np.median(im[400:600, 180:200][bgm[400:600, 180:200]], axis=0)
gapm = np.zeros((H, W), np.float32)
for c in (c1, c2):
    d = np.abs(xx - c[:, None])
    gapm = np.maximum(gapm, np.clip((half + 1.1 - d), 0, 1) * np.clip((g[:, None] - 1.0) / 0.8, 0, 1))
gapm *= ((yy >= 400) & (yy <= 540))
warp = warp * (1 - gapm[..., None]) + bgc * gapm[..., None]
col, a = key5(warp.clip(0, 255).astype(np.uint8), sharp=2.2, crease=False, blur=0.45)
comp = col * a[..., None] + bgc * (1 - a[..., None])
z = np.zeros((H, W), np.float32); z[405:595, 182:345] = 1
z = cv2.GaussianBlur(z, (0, 0), 5)
res = warp * (1 - z[..., None]) + comp * z[..., None]
inside = (a > 0.6) & (z > 0.5)
res[..., 2] = np.where(inside, np.minimum(res[..., 2], res[..., 1] + 3), res[..., 2])
Image.fromarray(res.clip(0, 255).astype(np.uint8)).save(out)
