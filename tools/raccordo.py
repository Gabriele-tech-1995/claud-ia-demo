"""Raccordo morbido sulla posa di riposo.

Sfuma gli ultimi N fotogrammi di una clip stacked-alpha (e con --anche-inizio anche i primi N) sul primo
fotogramma di una clip di riferimento (di solito src/assets/clips/hd/riposo.mp4): così tutte le clip si
raccordano sullo stesso identico fotogramma e il passaggio dall'una all'altra non ha scatti.

Uso:  python tools/raccordo.py in.mp4 riferimento.mp4 out.mp4 [N=8] [--anche-inizio]
Requisiti: ffmpeg nel PATH, numpy, opencv-python-headless.
"""
import subprocess, sys
import cv2
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith('--')]
src, anchor, dst = args[:3]
N = int(args[3]) if len(args) > 3 else 8
START = '--anche-inizio' in sys.argv
ok, A = cv2.VideoCapture(anchor).read()
A = A.astype(np.float32)
cap = cv2.VideoCapture(src)
n, W, H = int(cap.get(7)), int(cap.get(3)), int(cap.get(4))
enc = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                        '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'slow', '-movflags', '+faststart', dst],
                       stdin=subprocess.PIPE)
for i in range(n):
    ok, f = cap.read()
    if not ok:
        break
    w = 0.0
    k = i - (n - N)
    if k >= 0:
        t = (k + 1) / N
        w = t * t * (3 - 2 * t)  # smoothstep: parte e arriva senza scatti
    if START and i < N:
        t = (N - i) / N
        w = max(w, t * t * (3 - 2 * t))
    if w > 0:
        f = np.clip(f.astype(np.float32) * (1 - w) + A * w + 0.5, 0, 255).astype(np.uint8)
    enc.stdin.write(f.tobytes())
enc.stdin.close()
enc.wait()
