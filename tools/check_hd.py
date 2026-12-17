"""Risoluzione nativa o ingrandita? Verifica che la serie HD porti davvero più dettaglio della serie 720.

Uso:  python tools/check_hd.py clip_sorgente_o_hd.mp4 [--frames 6]
Per alcuni fotogrammi confronta il dettaglio fine (energia del laplaciano sulla figura) dell'immagine a 1080
con la stessa immagine ridotta a 720 e riportata a 1080. Se i valori coincidono, l'«HD» è solo un ingrandimento.
  rapporto ≥ 1,25  → dettaglio nativo: la serie HD ha senso;
  1,08 – 1,25      → guadagno modesto: HD solo su schermi grandi;
  < 1,08           → ingrandimento: usare la serie 720 ovunque (stessa resa, metà del peso).
Requisiti: ffmpeg, numpy, opencv-python.
"""
import subprocess, sys
import numpy as np, cv2

src = sys.argv[1]
nf = int(sys.argv[sys.argv.index('--frames') + 1]) if '--frames' in sys.argv else 6
probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,duration',
                        '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip().split(',')
W, H, dur = int(probe[0]), int(probe[1]), float(probe[2])
stacked = H > W * 2.5
vh = H // 2 if stacked else H
ratios = []
for i in range(nf):
    t = dur * (i + 0.5) / nf
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', src, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         capture_output=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(H, W, 3)[:vh]
    if stacked:
        mask = f.max(axis=2) > 8
    else:
        r, g, b = [f[..., c].astype(np.int32) for c in range(3)]
        mask = (b - np.maximum(r, g)) < 40                      # figura = tutto ciò che non è blu
    mask = cv2.erode(mask.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    gray = cv2.cvtColor(f, cv2.COLOR_RGB2GRAY).astype(np.float32)
    small = cv2.resize(gray, (720, round(vh * 720 / W)), interpolation=cv2.INTER_AREA)
    back = cv2.resize(small, (W, vh), interpolation=cv2.INTER_CUBIC)
    lap = lambda im: float(np.var(cv2.Laplacian(im, cv2.CV_32F)[mask]))
    ratios.append(lap(gray) / max(lap(back), 1e-6))
r = float(np.median(ratios))
print(f'risoluzione {W}x{vh}  rapporto dettaglio nativo/ingrandito: {r:.2f}  (per fotogramma: {", ".join(f"{x:.2f}" for x in ratios)})')
if W <= 720:
    print('ESITO  clip già a 720: niente da confrontare')
elif r >= 1.25:
    print('ESITO  dettaglio nativo: la serie HD porta più definizione')
elif r >= 1.08:
    print('ESITO  guadagno modesto: HD solo su schermi grandi')
else:
    print('ESITO  ingrandimento: usare la serie 720 ovunque')
