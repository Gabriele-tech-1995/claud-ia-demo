"""Direction A: chroma-key the Kling clips (flat blue #0047FF-ish background)
into 'stacked alpha' H.264 MP4: colour on top, matte (greyscale) below.
Played back through a tiny WebGL shader (works on every browser incl. iOS Safari).
Also writes the first frame as a transparent WebP poster.
Usage: python tools/a_key.py in.mp4 out_basename [width=720] [crf=16]

Qualità (v2): denoise temporale leggero sul sorgente (toglie la grana di compressione di Kling),
colore dei bordi ricostruito dai pixel pieni vicini (niente alone verde/blu sui capelli), crf 16.
v3: tetto del blu anche rispetto al verde (niente bordo viola sulle dita mosse).   (pip install -r tools/requirements.txt; needs ffmpeg)
"""
import subprocess, sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
OW = int(sys.argv[3]) if len(sys.argv) > 3 else 720
CRF = sys.argv[4] if len(sys.argv) > 4 else '16'

probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                        'stream=width,height,r_frame_rate', '-of', 'csv=p=0', src],
                       capture_output=True, text=True).stdout.strip().split(',')
W, H = int(probe[0]), int(probe[1])
fps = probe[2]
OH = round(H * OW / W / 2) * 2

dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-vf', 'hqdn3d=1:1:3:3',
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                        '-s', f'{OW}x{OH * 2}', '-r', fps, '-i', '-',
                        '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-pix_fmt', 'yuv420p',
                        '-profile:v', 'high', '-movflags', '+faststart', '-an', out + '.mp4'],
                       stdin=subprocess.PIPE)

def key(f):
    f = f.astype(np.float32)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    spill = b - np.maximum(r, g)              # background: ~190; skin/hair/dress: < 0
    a = 1.0 - np.clip((spill - 25.0) / (130.0 - 25.0), 0, 1)
    # despill: blue cannot exceed max(r,g) on the subject
    # (v3) il tetto è anche sul verde: su pelle rosata max(r,g) = r lasciava passare il blu nei bordi mossi
    #      (dita in movimento) e il bordo diventava viola. Nel personaggio il blu non supera mai di molto il verde.
    cap = np.minimum(np.maximum(r, g) * 1.02, g + 3)
    f[..., 2] = np.minimum(b, cap)
    # un-premultiply the blue background out of edge pixels
    bg = np.array([0, 67, 250], np.float32)
    ae = np.clip(a, 0.05, 1)[..., None]
    rgbc = np.clip((f - bg * (1 - ae)) / ae, 0, 255)
    rgbc = np.where((a > 0.98)[..., None], f, rgbc)
    rgbc[..., 2] = np.minimum(rgbc[..., 2], np.minimum(np.maximum(rgbc[..., 0], rgbc[..., 1]) * 1.02, rgbc[..., 1] + 3))
    return rgbc, a

n = 0
fs = W * H * 3
import cv2
while True:
    buf = dec.stdout.read(fs)
    if len(buf) < fs:
        break
    frame = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    rgbc, a = key(frame)
    a = cv2.GaussianBlur(a, (0, 0), 0.8)
    a = np.clip((a - 0.10) / 0.90, 0, 1)          # choke against the light rim Kling draws around hair
    # edge decontamination: semi-transparent pixels take the colour of nearby solid pixels
    solid = (a > 0.99).astype(np.float32)
    num = cv2.GaussianBlur(rgbc * solid[..., None], (0, 0), 3.0)
    den = cv2.GaussianBlur(solid, (0, 0), 3.0)[..., None]
    fill = num / np.maximum(den, 1e-4)
    w = np.where(den > 0.02, np.clip((0.99 - a) / 0.35, 0, 1)[..., None], 0)
    rgbc = rgbc * (1 - w) + fill * w
    rgbc[..., 2] = np.minimum(rgbc[..., 2], rgbc[..., 1] + 3)   # tetto finale del blu, dopo la ricostruzione dei bordi
    rgbc = rgbc * a[..., None]   # premultiplied colour, matte below
    rgbc = cv2.resize(rgbc, (OW, OH), interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, (OW, OH), interpolation=cv2.INTER_AREA)
    m = (a * 255 + 0.5).astype(np.uint8)
    stacked = np.vstack([rgbc.astype(np.uint8), np.dstack([m, m, m])])
    enc.stdin.write(stacked.tobytes())
    if n == 0:
        poster = np.dstack([np.clip(rgbc / np.maximum(a[..., None], 1e-3), 0, 255).astype(np.uint8), m])
        Image.fromarray(poster, 'RGBA').save(out + '_poster.webp', quality=90, method=6)
    n += 1
enc.stdin.close(); enc.wait(); dec.wait()
print(out, n, 'frames', f'{OW}x{OH}')
