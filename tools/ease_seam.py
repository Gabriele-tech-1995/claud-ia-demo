"""Chiusura morbida di una clip: gli ultimi N fotogrammi convergono gradualmente (dissolvenza con curva
smoothstep) verso il primo fotogramma, che è la posa di raccordo comune. Serve quando il modello video
«scatta» sull'ultimo fotogramma per agganciare l'immagine finale richiesta.

Uso:  python tools/ease_seam.py sorgente.mp4 uscita.mp4 [N=12] [--drop-last]
  --drop-last  scarta l'ultimo fotogramma (quello dello scatto) prima della dissolvenza
Requisiti: ffmpeg, numpy.
"""
import subprocess, sys
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith('--')]
src, out = args[:2]
N = int(args[2]) if len(args) > 2 else 12
drop = '--drop-last' in sys.argv
W, H = (int(v) for v in subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                                         '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip().split(','))
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
if drop: F = F[:-1]
first = F[0].astype(np.float32)
n = len(F)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                        '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
for i in range(n):
    k = i - (n - N)                       # 0 .. N-1 negli ultimi N fotogrammi
    if k < 0:
        enc.stdin.write(F[i].tobytes()); continue
    t = (k + 1) / (N + 1)                  # l'ultimo resta a un passo dal primo: niente fotogramma doppio al raccordo
    w = t * t * (3 - 2 * t)
    enc.stdin.write(np.clip(F[i] * (1 - w) + first * w + 0.5, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait()
print(f'fotogrammi {n}, dissolvenza sugli ultimi {N}' + (', ultimo scartato' if drop else ''))
