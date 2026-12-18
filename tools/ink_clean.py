"""Toglie le macchie d'inchiostro inventate dal modello video (per esempio un tatuaggio sul palmo durante il
saluto) dentro un riquadro, fotogramma per fotogramma. Va lanciato PRIMA di tattoo_track.py, con un riquadro
che non comprenda la mano a riposo.

Uso:  python tools/ink_clean.py sorgente.mp4 uscita.mp4 x1 y1 x2 y2
Una macchia è un gruppo di pixel grigio-blu (R-B < 40), lontano dal fondo blu (gli spazi tra le dita
non si toccano) e circondato da pelle (R-B mediano > 60 nell'anello
intorno), di 12–900 pixel. Viene riempita dai bordi (inpainting) con la luminosità della pelle intorno.
Controllare sempre a occhio i fotogrammi ripuliti: su mani sfocate il filtro può scambiare per inchiostro
lo spazio tra le dita (con fondo blu vicino la macchia viene scartata).
Requisiti: ffmpeg, numpy, opencv-python.
"""
import subprocess, sys
import numpy as np, cv2

src, out = sys.argv[1:3]
x1, y1, x2, y2 = (int(v) for v in sys.argv[3:7])
W, H = 1080, 1920
dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                        '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
n = fixed = 0
while True:
    b = dec.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    f = np.frombuffer(b, np.uint8).reshape(H, W, 3).copy()
    n += 1
    reg = f[y1:y2, x1:x2]
    d = reg.astype(np.int32)
    rb = d[..., 0] - d[..., 2]
    ink = ((rb < 40) & (rb > -40) & (d[..., 0] > 50) & (d[..., 1] <= d[..., 0] + 10)).astype(np.uint8)
    ink = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    k, lab, st, _ = cv2.connectedComponentsWithStats(ink)
    mask = np.zeros(ink.shape, np.uint8)
    for i in range(1, k):
        if not 12 <= st[i, cv2.CC_STAT_AREA] <= 900: continue
        bl = (lab == i).astype(np.uint8)
        ring = cv2.dilate(bl, np.ones((9, 9), np.uint8)) - cv2.dilate(bl, np.ones((3, 3), np.uint8))
        near = cv2.dilate(bl, np.ones((25, 25), np.uint8)) > 0
        if (d[..., 2] - np.maximum(d[..., 0], d[..., 1]))[near].max() > 30: continue   # tocca il fondo blu: è uno spazio tra le dita, non inchiostro
        if ring.sum() and np.median(rb[ring > 0]) > 60 and np.mean(rb[ring > 0] > 50) > 0.85:
            mask |= bl
    if mask.any():
        fixed += 1
        m = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) * 255
        patch = cv2.inpaint(reg, m, 4, cv2.INPAINT_TELEA).astype(np.float32)
        ringm = (cv2.dilate(m, np.ones((9, 9), np.uint8)) > 0) & (m == 0)
        r32 = reg.astype(np.float32)
        gain = np.clip(np.median(r32[ringm].mean(1)) / max(float(patch[m > 0].mean()), 1.0), 1.0, 1.15)
        patch = cv2.GaussianBlur(patch * gain, (0, 0), 1.0)
        soft = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 1.4)[..., None]
        f[y1:y2, x1:x2] = np.clip(r32 * (1 - soft) + patch * soft, 0, 255).astype(np.uint8)
    enc.stdin.write(f.tobytes())
enc.stdin.close(); enc.wait()
print(f'fotogrammi {n}, ripuliti {fixed}')
