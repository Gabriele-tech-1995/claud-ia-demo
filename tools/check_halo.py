"""Aloni dello scontorno: misura quanto i pixel di bordo (alfa tra 0,25 e 0,95) tendono al blu del fondo.

Uso:  python tools/check_halo.py clip_stacked.mp4
Per ogni fotogramma conta i pixel di bordo il cui colore (de-premoltiplicato) ha il blu sopra il verde di oltre
10 livelli: è il segno del fondo blu rimasto (alone azzurro o viola). Stampa la percentuale peggiore e media.
  ≤ 0,5 %  → nessun alone visibile;  oltre → da correggere.
Requisiti: ffmpeg, numpy.
"""
import subprocess, sys
import numpy as np
src = sys.argv[1]
W, H = (int(v) for v in subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                                         '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip().split(','))
dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
h = H // 2; vals = []
while True:
    b = dec.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    f = np.frombuffer(b, np.uint8).reshape(H, W, 3)
    a = f[h:, :, 0].astype(np.float32) / 255
    edge = (a > 0.25) & (a < 0.95)   # sotto 0,25 la de-premoltiplicazione amplifica solo il rumore di compressione
    if not edge.any(): vals.append(0.0); continue
    c = f[:h][edge].astype(np.float32) / a[edge][:, None]
    vals.append(float(((c[:, 2] - c[:, 1]) > 10).mean() * 100))
v = np.array(vals); worst = int(v.argmax())
print(f'pixel di bordo bluastri: media {v.mean():.2f} %, peggiore {v.max():.2f} % (fotogramma {worst})')
print('ESITO  OK: nessun alone' if v.max() <= 0.5 else 'ESITO  DA RIVEDERE: alone sul bordo')
