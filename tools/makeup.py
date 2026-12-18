"""Trucco professionale non distruttivo sul volto di CLAUD-IA, su immagini e su clip esistenti.

Non genera nulla e non sposta un pixel: la geometria del volto (forma di occhi, naso, labbra, sopracciglia,
zigomi, mandibola, sorriso) resta quella dell'originale. Lavora solo su colore e luminosità, dentro maschere
morbide costruite sui 478 punti del volto (MediaPipe Face Landmarker), ricalcolati a ogni fotogramma:
  - occhiaie e ombre sotto gli occhi: schiarite verso il tono della guancia
  - rughe sottili (sotto gli occhi e zampe di gallina): ridotte, non cancellate (separazione di frequenze)
  - carnagione: un po' più luminosa e fresca
  - blush leggerissimo sugli zigomi
  - rossetto rosa nude satinato (niente lucido: i riflessi delle labbra sono attenuati, non aumentati)
  - ciglia: linea delle ciglia superiori leggermente più scura e piena, ombretto neutro appena accennato
Tre intensità: delicata (0.45), moderata (0.7), marcata (1.0).

Uso:
  python tools/makeup.py immagine.png uscita.png --t 0.7 [--box x0 y0 lato]
  python tools/makeup.py clip.mp4 uscita.mp4 --t 0.7 --video        (clip 1080x1920 su fondo blu, prima di a_key)
Requisiti: numpy, opencv-python, mediapipe (modello face_landmarker.task accanto allo script o in MAKEUP_MODEL).
"""
import os, sys, subprocess
import numpy as np, cv2

LIPS_OUT = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
LIPS_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191]
EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]
EYE_L = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]
UP_R = [33, 246, 161, 160, 159, 158, 157, 173, 133]
UP_L = [263, 466, 388, 387, 386, 385, 384, 398, 362]
LOW_R = [33, 7, 163, 144, 145, 153, 154, 155, 133]
LOW_L = [263, 249, 390, 373, 374, 380, 381, 382, 362]
BROW_R = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46]
BROW_L = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]
OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176,
        149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
CHEEK_R, CHEEK_L = 50, 280


def _poly(shape, pts, blur):
    m = np.zeros(shape, np.float32)
    cv2.fillPoly(m, [np.round(pts).astype(np.int32)], 1.0, cv2.LINE_AA)
    return cv2.GaussianBlur(m, (0, 0), blur) if blur > 0 else m


def masks(shape, P):
    """Maschere morbide (0..1) per ogni intervento, dalla matrice P (478x2, pixel)."""
    ew = np.linalg.norm(P[33] - P[133])  # larghezza dell'occhio: scala del volto
    s = ew / 60.0
    eye = np.maximum(_poly(shape, P[EYE_R], 0), _poly(shape, P[EYE_L], 0))
    eye_d = cv2.GaussianBlur(cv2.dilate(eye, np.ones((int(5 * s) | 1,) * 2, np.uint8)), (0, 0), 2 * s)
    brow = np.maximum(_poly(shape, P[BROW_R], 0), _poly(shape, P[BROW_L], 0))
    brow_d = cv2.GaussianBlur(cv2.dilate(brow, np.ones((int(7 * s) | 1,) * 2, np.uint8)), (0, 0), 3 * s)
    lips = _poly(shape, P[LIPS_OUT], 0) - _poly(shape, P[LIPS_IN], 0)
    lips = np.clip(lips, 0, 1)
    lips_s = cv2.GaussianBlur(lips, (0, 0), 1.2 * s)
    lips_d = cv2.GaussianBlur(cv2.dilate(_poly(shape, P[LIPS_OUT], 0), np.ones((int(9 * s) | 1,) * 2, np.uint8)), (0, 0), 3 * s)
    skin = _poly(shape, P[OVAL], 0)
    skin = cv2.erode(skin, np.ones((int(9 * s) | 1,) * 2, np.uint8))
    skin = cv2.GaussianBlur(skin, (0, 0), 6 * s) * (1 - eye_d) * (1 - brow_d) * (1 - lips_d)

    under = np.zeros(shape, np.float32)
    crow = np.zeros(shape, np.float32)
    lash = np.zeros(shape, np.float32)
    lid = np.zeros(shape, np.float32)
    for low, up, outer, inner in ((LOW_R, UP_R, 33, 133), (LOW_L, UP_L, 263, 362)):
        lo = P[low]
        down = np.array([0, 0.5 * ew])
        band = np.vstack([lo, (lo + down)[::-1]])
        under = np.maximum(under, _poly(shape, band, 0))
        o = P[outer]; d = (P[outer] - P[inner]); d = d / np.linalg.norm(d)
        c = o + d * 0.32 * ew + np.array([0, 0.05 * ew])
        cv2.ellipse(crow, tuple(np.round(c).astype(int)), (int(0.30 * ew), int(0.34 * ew)), 0, 0, 360, 1.0, -1, cv2.LINE_AA)
        upl = P[up]
        cv2.polylines(lash, [np.round(upl - np.array([0, 0.6 * s])).astype(np.int32)], False, 1.0, max(1, int(round(2.8 * s))), cv2.LINE_AA)
        # piccola estensione verso l'esterno, appena accennata
        cv2.line(lash, tuple(np.round(o).astype(int)), tuple(np.round(o + d * 0.10 * ew - np.array([0, 0.05 * ew])).astype(int)), 0.7, max(1, int(round(1.6 * s))), cv2.LINE_AA)
        top = upl - np.array([0, 0.30 * ew])
        lid = np.maximum(lid, _poly(shape, np.vstack([upl, top[::-1]]), 0))
    under = cv2.GaussianBlur(under, (0, 0), 0.2 * ew) * (1 - eye_d)
    crow = cv2.GaussianBlur(crow, (0, 0), 0.10 * ew) * (1 - eye_d) * skin.clip(0, 1) ** 0.2
    lash = cv2.GaussianBlur(lash, (0, 0), 0.7 * s)
    lid = cv2.GaussianBlur(lid, (0, 0), 0.08 * ew) * (1 - eye_d) * (1 - brow_d)

    blush = np.zeros(shape, np.float32)
    for k in (CHEEK_R, CHEEK_L):
        c = P[k] + np.array([0, -0.10 * ew])
        cv2.ellipse(blush, tuple(np.round(c).astype(int)), (int(0.55 * ew), int(0.38 * ew)), -15 if k == CHEEK_R else 15, 0, 360, 1.0, -1, cv2.LINE_AA)
    blush = cv2.GaussianBlur(blush, (0, 0), 0.28 * ew) * skin
    return dict(skin=skin, under=under, crow=crow, lips=lips_s, lash=lash, lid=lid, blush=blush, scale=s)


def apply(img, P, t):
    """img BGR uint8, P punti del volto (478x2 in pixel di img), t intensità 0..1."""
    M = masks(img.shape[:2], P)
    s = M['scale']
    f = img.astype(np.float32)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]

    # 1) rughe sottili: separazione di frequenze, dettaglio fine ridotto (non cancellato)
    low = cv2.GaussianBlur(L, (0, 0), 2.2 * s)
    hi = L - low
    lines = np.clip(M['under'] + M['crow'], 0, 1)
    L = low + hi * (1 - 0.7 * t * lines)

    # 2) occhiaie: schiarisce solo ciò che è più scuro del tono della guancia, e toglie il grigio-viola
    cheek = (M['blush'] > 0.5 * M['blush'].max())
    Lref = np.median(L[cheek]) if cheek.any() else np.median(L[M['skin'] > 0.5])
    Aref = np.median(A[cheek]) if cheek.any() else 128
    Bref = np.median(B[cheek]) if cheek.any() else 140
    dark = np.clip(cv2.GaussianBlur(Lref - L, (0, 0), 3 * s), 0, 14)
    L = L + 1.0 * t * dark * M['under']
    A = A + 0.12 * t * (Aref - A) * M['under']
    B = B + 0.25 * t * (Bref - B) * M['under']

    # 3) carnagione più luminosa e fresca (leggera, senza effetto porcellana: la grana resta)
    L = L + t * 4.0 * M['skin']
    B = B + t * 1.2 * M['skin']

    # 4) blush leggerissimo
    A = A + t * 5.0 * M['blush']
    B = B - t * 1.0 * M['blush']

    # 5) rossetto rosa nude satinato: colore sulle labbra, riflessi attenuati (niente lucido)
    lp = M['lips']
    Lm = np.median(L[lp > 0.6]) if (lp > 0.6).any() else L.mean()
    spec = np.clip(L - (Lm + 12), 0, None)
    L = L - 0.45 * t * spec * lp - t * 1.5 * lp
    A = A + (t * 0.55) * ((149.0) - A) * lp
    B = B + (t * 0.55) * ((144.0) - B) * lp

    # 6) ombretto neutro appena accennato sulla palpebra mobile
    L = L - t * 3.0 * M['lid']
    B = B + t * 1.0 * M['lid']

    lab2 = np.dstack([L, A, B]).clip(0, 255).astype(np.uint8)
    out = cv2.cvtColor(lab2, cv2.COLOR_LAB2BGR).astype(np.float32)

    # 7) ciglia: linea superiore un po' più scura e piena (moltiplicativa, segue la palpebra)
    out = out * (1 - 0.42 * t * M['lash'][..., None])
    return out.clip(0, 255).astype(np.uint8)


class Landmarks:
    def __init__(self, video=False):
        import mediapipe as mp
        from mediapipe.tasks import python as mpt
        from mediapipe.tasks.python import vision
        here = os.path.dirname(os.path.abspath(__file__))
        model = os.environ.get('MAKEUP_MODEL', os.path.join(here, 'face_landmarker.task'))
        mode = vision.RunningMode.VIDEO if video else vision.RunningMode.IMAGE
        self.mp = mp
        self.lm = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
            base_options=mpt.BaseOptions(model_asset_path=model), running_mode=mode, num_faces=1))
        self.video = video

    def __call__(self, crop_bgr, ts_ms=0):
        im = self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=np.ascontiguousarray(cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB)))
        r = self.lm.detect_for_video(im, ts_ms) if self.video else self.lm.detect(im)
        if not r.face_landmarks:
            return None
        h, w = crop_bgr.shape[:2]
        return np.array([[p.x * w, p.y * h] for p in r.face_landmarks[0]], np.float32)


def _face_box(P, W, H, pad=0.9):
    x0, y0 = P.min(0); x1, y1 = P.max(0)
    c = ((x0 + x1) / 2, (y0 + y1) / 2); side = int(max(x1 - x0, y1 - y0) * (1 + pad))
    bx = int(np.clip(c[0] - side / 2, 0, W - side)); by = int(np.clip(c[1] - side / 2, 0, H - side))
    return bx, by, side


def run_video(src, out, t, box0):
    W, H = 1080, 1920
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True).stdout
    F = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
    det = Landmarks(video=True)
    bx, by, side = box0
    Ps, boxes = [], []
    for i, f in enumerate(F):
        P = det(f[by:by + side, bx:bx + side], int(i * 1000 / 24))
        if P is None:
            Ps.append(None); boxes.append((bx, by)); continue
        Ps.append(P + np.array([bx, by], np.float32)); boxes.append((bx, by))
        bx, by, side = _face_box(Ps[-1], W, H) if True else (bx, by, side)
    # i punti mancanti si interpolano; poi un filtro leggero toglie il tremolio senza ritardare i movimenti
    idx = [i for i, p in enumerate(Ps) if p is not None]
    A = np.zeros((len(Ps), 478, 2), np.float32)
    for i in range(len(Ps)):
        if Ps[i] is not None:
            A[i] = Ps[i]
        else:
            j0 = max([j for j in idx if j < i], default=idx[0]); j1 = min([j for j in idx if j > i], default=idx[-1])
            a = 0 if j1 == j0 else (i - j0) / (j1 - j0)
            A[i] = Ps[j0] * (1 - a) + Ps[j1] * a
    k = np.array([1, 4, 6, 4, 1], np.float32); k /= k.sum()
    Apad = np.concatenate([A[:1].repeat(2, 0), A, A[-1:].repeat(2, 0)])
    S = sum(k[j] * Apad[j:j + len(A)] for j in range(5))
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                            '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for f, P in zip(F, S):
        x0, y0, side = _face_box(P, W, H, pad=0.5)
        o = f.copy()
        o[y0:y0 + side, x0:x0 + side] = apply(f[y0:y0 + side, x0:x0 + side], P - np.array([x0, y0], np.float32), t)
        enc.stdin.write(o.tobytes())
    enc.stdin.close(); enc.wait()
    print(f'fotogrammi {len(F)}, volto trovato in {len(idx)}')


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    t = float(sys.argv[sys.argv.index('--t') + 1]) if '--t' in sys.argv else 0.7
    a = [x for x in a if x != str(t) and x != sys.argv[sys.argv.index('--t') + 1]] if '--t' in sys.argv else a
    if '--video' in sys.argv:
        run_video(a[0], a[1], t, (300, 120, 480))
    else:
        img = cv2.imread(a[0])
        H, W = img.shape[:2]
        if '--box' in sys.argv:
            i = sys.argv.index('--box'); bx, by, side = (int(v) for v in sys.argv[i + 1:i + 4])
        else:
            bx, by, side = 0, 0, min(W, H)
        crop = img[by:by + side, bx:bx + side]
        P = Landmarks()(crop)
        img[by:by + side, bx:bx + side] = apply(crop, P, t)
        cv2.imwrite(a[1], img)
