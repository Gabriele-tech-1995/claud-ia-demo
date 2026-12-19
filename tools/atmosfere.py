"""Riillumina la fotografia dell'uliveto per le atmosfere del giorno, zona per zona (cielo, monti, uliveto, banco).
Stesso paesaggio e stessa inquadratura: cambiano solo luce e colore. Nessun servizio esterno.
uso: python relight.py <uliveto.jpg> <cartella di uscita>"""
import sys, numpy as np, cv2

def median1d(a, k):
    p = np.pad(a, k // 2, mode='edge'); return np.array([np.median(p[i:i + k]) for i in range(len(a))])

def masks(im8):
    im = im8.astype(np.float32) / 255; H, W = im.shape[:2]
    lum = im @ np.array([0.0722, 0.7152, 0.2126], np.float32)
    sm = cv2.GaussianBlur(im8, (0, 0), 2.0); hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV).astype(np.float32)
    hue, sat = hsv[..., 0] * 2, hsv[..., 1] / 255; lums = cv2.GaussianBlur(lum, (0, 0), 2.0)
    yy = np.mgrid[0:H, 0:W][0].astype(np.float32); yn = yy / H
    veg = (((hue > 25) & (hue < 170) & (sat > 0.15)) | (lums < 0.62))
    veg = cv2.morphologyEx(veg.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
    # il profilo dei monti: scendendo dal cielo, il primo punto in cui la luce cala di colpo
    y0, y1 = int(0.13 * H), int(0.36 * H); ridge = np.full(W, np.nan)
    drop = lums[y0 - 5:y1 - 5] - lums[y0 + 3:y1 + 3]
    for x in range(W):
        hit = np.nonzero(drop[:, x] > 0.035)[0]
        if len(hit) and not veg[y0 + hit[0] - 6:y0 + hit[0] + 2, x].any(): ridge[x] = y0 + hit[0]
    ok = ~np.isnan(ridge); xs = np.arange(W); ridge = median1d(np.interp(xs, xs[ok], ridge[ok]), 15)
    xa, xb = int(0.32 * W), int(0.895 * W); ridge[:xa] = np.median(ridge[xa:xa + 60]); ridge[xb:] = np.median(ridge[xb - 60:xb])   # ai lati ci sono gli ulivi: lì il profilo resta piatto
    ridge = cv2.GaussianBlur(ridge.reshape(1, -1).astype(np.float32), (0, 0), 1.5).ravel()
    above = yy < ridge[None, :]
    sky = cv2.morphologyEx((above & ~veg).astype(np.float32), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    mnt = cv2.morphologyEx(((~above) & (yn < 0.40) & ~veg).astype(np.float32), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    sky = cv2.GaussianBlur(sky, (0, 0), 1.2); mnt = cv2.GaussianBlur(mnt, (0, 0), 1.2) * (1 - sky)
    bench = np.clip((yy - 0.7075 * H) / 1.5 + 0.5, 0, 1)
    land = np.clip(1 - sky - mnt, 0, 1) * (1 - bench)
    return sky, mnt, land, bench, ridge

C = lambda r, g, b: np.array([b, g, r], np.float32)   # colori scritti in RGB, immagine in BGR
def lumof(x): return x @ np.array([0.0722, 0.7152, 0.2126], np.float32)
def satur(x, s): l = lumof(x)[..., None]; return l + (x - l) * s
def blob(H, W, cx, cy, rx, ry):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); return np.exp(-(((xx / W - cx) / rx) ** 2 + ((yy / H - cy) / ry) ** 2))

# Ogni atmosfera: cielo (zenit, metà, orizzonte, quanto sostituisce l'originale), bagliori, monti, uliveto, banco.
P = {
 'alba': dict(sky=(C(.50,.60,.82), C(.93,.74,.72), C(1.0,.80,.62), .92), glow=[(.30,.30,.34,.16,C(1.0,.72,.50),.34)], flare=.55,
              mnt=(C(.62,.56,.72), .45), land=dict(gain=.74, gamma=1.08, tint=C(1.02,.92,.93), sat=.78, haze=(C(.96,.80,.76), .42), side=.0), bench=dict(gain=.80, tint=C(1.02,.94,.95), sat=.85), stars=0),
 'pomeriggio': dict(sky=(C(.36,.58,.90), C(.62,.78,.95), C(.88,.93,.97), .62), glow=[], flare=.30, mnt_keep=.8,
              mnt=(C(.56,.68,.86), .55), land=dict(gain=1.0, gamma=1.04, tint=C(1.04,1.0,.93), sat=1.14, haze=(C(.86,.92,.98), .10), side=.0), bench=dict(gain=1.0, tint=C(1.03,1.0,.95), sat=1.05), stars=0),
 'tramonto': dict(sky=(C(.36,.42,.70), C(.96,.60,.46), C(1.0,.74,.40), .95), glow=[(.10,.30,.36,.20,C(1.0,.62,.28),.55), (.10,.33,.12,.07,C(1.0,.90,.62),.5)], flare=.45,
              mnt=(C(.50,.42,.60), .50), land=dict(gain=.80, gamma=1.12, tint=C(1.10,.90,.70), sat=.96, haze=(C(1.0,.66,.44), .30), side=.30), bench=dict(gain=.84, tint=C(1.14,.90,.72), sat=1.0), stars=0),
 'crepuscolo': dict(sky=(C(.10,.15,.36), C(.34,.33,.58), C(.92,.56,.46), .98), glow=[(.12,.31,.40,.10,C(1.0,.50,.34),.30)], flare=.85,
              mnt=(C(.17,.18,.36), .80), land=dict(gain=.40, gamma=1.18, tint=C(.80,.84,1.12), sat=.55, haze=(C(.46,.40,.60), .30), side=.10), bench=dict(gain=.46, tint=C(.86,.88,1.08), sat=.6), stars=.35),
 'notte': dict(sky=(C(.020,.035,.105), C(.045,.075,.19), C(.10,.16,.32), 1.0), glow=[(.06,.10,.30,.34,C(.50,.62,.90),.20)], flare=.93,
              mnt=(C(.045,.065,.14), .85), land=dict(gain=.25, gamma=1.22, tint=C(.62,.80,1.16), sat=.42, haze=(C(.10,.16,.30), .40), side=.0), bench=dict(gain=.27, tint=C(.74,.84,1.12), sat=.5), stars=1.0),
}

def stars(H, W, sky, ridge, amount, seed=7):
    rng = np.random.default_rng(seed); out = np.zeros((H, W), np.float32); n = int(340 * amount)
    for _ in range(n):
        x = rng.integers(0, W); y = int(rng.random() ** 1.25 * ridge[x] * 0.96)
        m = rng.random() ** 3.2                                    # poche luminose, molte deboli
        out[y, x] += 0.25 + 0.75 * m
        if m > 0.55: out[max(y - 1, 0):y + 2, max(x - 1, 0):x + 2] += 0.22 * m
    out = cv2.GaussianBlur(out, (0, 0), 0.62) * 2.4
    fade = np.clip(1 - (np.mgrid[0:H, 0:W][0] / ridge[None, :]) ** 3, 0, 1)   # verso l'orizzonte l'aria le spegne
    return np.clip(out, 0, 1) * fade * (sky > 0.97) * amount

def relight(im8, p, M):
    sky, mnt, land, bench, ridge = M; im = im8.astype(np.float32) / 255; H, W = im.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); lum = lumof(im)
    # il sole alto dietro l'ulivo di sinistra: negli altri momenti si abbassa o sparisce
    fl = blob(H, W, 0.02, 0.02, 0.36, 0.46)[..., None] * p['flare']
    base = im * (1 - fl) + (im ** 1.9 * 0.62) * fl
    # cielo
    z, m, h, a = p['sky']; t = np.clip(yy / (0.30 * H), 0, 1)[..., None]
    grad = np.where(t < .6, z + (m - z) * (np.minimum(t, .6) / .6) ** 1.2, m + (h - m) * (np.maximum(t - .6, 0) / .4) ** 1.1)
    detail = np.clip(lum / np.maximum(cv2.GaussianBlur(lum, (0, 0), 30), 1e-3), 0.93, 1.05)[..., None]
    skyc = (base * (1 - a) + grad * a) * (1 + (detail - 1) * 0.6)
    for cx, cy, rx, ry, col, k in p['glow']: skyc = skyc + blob(H, W, cx, cy, rx, ry)[..., None] * col * k
    # uliveto
    L = p['land']; lc = satur(base ** L['gamma'] * L['gain'], L['sat']) * L['tint']
    if L['side']: lc = lc * (1 + L['side'] * (0.5 - xx / W) * 1.4)[..., None]          # la luce radente arriva da sinistra
    depth = np.clip((0.7075 * H - yy) / (0.7075 * H - ridge[None, :]), 0, 1) ** 1.8
    hz = (depth * L['haze'][1])[..., None]; lc = lc * (1 - hz) + L['haze'][0] * hz
    for cx, cy, rx, ry, col, k in p['glow']: lc = lc + blob(H, W, cx, cy, rx * .8, ry * 1.6)[..., None] * col * k * 0.45 * np.clip(lum[..., None] * 1.3, 0, 1)
    # monti
    mt, mh = p['mnt']; dark = np.clip((0.97 - cv2.GaussianBlur(lum, (0, 0), 1.0)) / 0.30, 0, 1)[..., None]   # le creste vicine sono più scure di quelle lontane
    near = h * (1 - mh) + mt * mh; mntc = near + (mt - near) * (0.30 + 0.70 * dark)
    if p.get('mnt_keep'): mntc = mntc * (1 - p['mnt_keep']) + base * C(.93, .97, 1.03) * p['mnt_keep']
    low = (np.clip((yy - ridge[None, :]) / (0.11 * H), 0, 1) ** 1.6 * 0.75)[..., None]; mntc = mntc * (1 - low) + lc * low   # in basso i monti sfumano nelle colline
    # banco
    B = p['bench']; bc = satur(im * B['gain'], B['sat']) * B['tint']
    if L['side']: bc = bc * (1 + L['side'] * 0.6 * (0.5 - xx / W))[..., None]
    out = skyc * sky[..., None] + mntc * mnt[..., None] + lc * land[..., None] + bc * bench[..., None]
    if p['stars']: out = out + stars(H, W, sky, ridge, p['stars'])[..., None] * C(.92, .95, 1.0)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]; im8 = cv2.imread(src); M = masks(im8)
    for name, p in P.items():
        cv2.imwrite(f'{dst}/uliveto-{name}.webp', relight(im8, p, M), [cv2.IMWRITE_WEBP_QUALITY, 84])
        print(name)
