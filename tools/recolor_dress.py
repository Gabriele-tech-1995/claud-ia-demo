"""Ricolora l'abito (verde oliva → giallo) nelle clip stacked-alpha: colore premoltiplicato sopra, maschera sotto.
Uso: python tools/recolor_dress.py in.mp4 out.mp4   (cambiare STOPS/COLS per un altro colore)
Metodo: maschera dell'abito per tinta (oliva), poi "gradient map" sulla luminosità verso una palette gialla:
conserva pieghe, riflessi del raso e ricamo, senza macchie."""
import sys, numpy as np, cv2

STOPS = np.array([0.0, 0.30, 0.62, 0.85, 1.0], np.float32)
COLS = np.array([[62, 40, 6], [176, 118, 14], [232, 178, 34], [250, 214, 92], [255, 244, 190]], np.float32)

def gradient(t):
    out = np.empty(t.shape + (3,), np.float32)
    for c in range(3): out[..., c] = np.interp(t, STOPS, COLS[:, c])
    return out

def recolor(frame, H=1280):
    col = frame[:H].astype(np.float32); m = frame[H:, :, 0:1].astype(np.float32) / 255
    rgb = np.clip(col / np.maximum(m, 1e-3), 0, 255)
    hsv = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    # 1) nucleo dell'abito: tinta oliva saturata; 2) regione = nucleo ripulito dai puntini e chiuso con un
    #    elemento grande (copre le pieghe scure poco sature); 3) esclusi pelle/capelli e metalli chiari
    core = ((h >= 21) & (h <= 50) & (s >= 30) & (m[..., 0] > 0.5)).astype(np.uint8)
    core = cv2.morphologyEx(core, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    region = cv2.morphologyEx(core, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
    skin_hair = ((h <= 20) | (h >= 150)) & (s >= 45)
    # pelle e capelli sono zone grandi e continue; le ombre brune delle pieghe sono macchie piccole: si tengono nell'abito
    n, lab, stats, _ = cv2.connectedComponentsWithStats(skin_hair.astype(np.uint8), connectivity=8)
    big = np.zeros(n, bool); big[1:] = stats[1:, cv2.CC_STAT_AREA] >= 2500
    skin_hair = big[lab]
    metal = (s < 30) & (v > 130)
    w = (region > 0) & ~skin_hair & ~metal & (m[..., 0] > 0.02)
    w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1.2)[..., None]
    lum = (0.30 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2])
    t = np.clip((lum - 12) / 150, 0, 1)
    yel = gradient(t)
    out = rgb * (1 - w) + yel * w
    res = frame.copy(); res[:H] = np.clip(out * m, 0, 255).astype(np.uint8)
    return res

if __name__ == '__main__':
    import subprocess
    src, dst = sys.argv[1], sys.argv[2]
    W, HH = 720, 2560
    dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{HH}', '-r', '24', '-i', '-',
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                            '-movflags', '+faststart', '-an', dst], stdin=subprocess.PIPE)
    n = 0
    while True:
        b = dec.stdout.read(W * HH * 3)
        if len(b) < W * HH * 3: break
        enc.stdin.write(recolor(np.frombuffer(b, np.uint8).reshape(HH, W, 3)).tobytes()); n += 1
    enc.stdin.close(); enc.wait(); dec.wait(); print(dst, n)
