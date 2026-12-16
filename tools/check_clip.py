"""Verifica che una clip sia compatibile con il player CLAUD-IA (vedi docs/CLIP_SPEC.md).

Uso:  python tools/check_clip.py nuova.mp4 [--ref src/assets/clips/idle.mp4] [--start-only | --end-only] [--hd]
Controlla: contenitore/codec/profilo/pixel format, risoluzione 720x2560 (con --hd: 1080x3840), 24 fps, assenza di audio, faststart,
maschera nella metà inferiore (grigia, con fondo trasparente ai bordi), e che il PRIMO e l'ULTIMO fotogramma
coincidano con la posa master di riposo (primo fotogramma della clip di riferimento).
Clip d'ingresso (intro) e di uscita (goodbye) non iniziano/finiscono sulla posa master: usare
--end-only (ingresso: conta solo l'ultimo fotogramma) o --start-only (uscita: conta solo il primo).
Requisiti: ffmpeg/ffprobe nel PATH, numpy.
"""
import json, subprocess, sys
import numpy as np

W, H, FPS = (1080, 1920, 24) if '--hd' in sys.argv else (720, 1280, 24)
MAX_POSE_DIFF = 3.0   # differenza media assoluta (0-255) consentita rispetto alla posa master


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', path],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def frames(path, which):
    """which: 'first' | 'last' → array (2H, W, 3) uint8"""
    args = ['ffmpeg', '-v', 'error']
    if which == 'last':
        args += ['-sseof', '-0.3']
    args += ['-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    raw = subprocess.run(args, capture_output=True, check=True).stdout
    n = len(raw) // (W * 2 * H * 3)
    if n == 0:
        raise SystemExit(f'impossibile decodificare {path}')
    arr = np.frombuffer(raw[: n * W * 2 * H * 3], np.uint8).reshape(n, 2 * H, W, 3)
    return arr[0] if which == 'first' else arr[-1]


def composite(f):
    """colore premoltiplicato + maschera → immagine su grigio medio (per confrontare le pose)"""
    c = f[:H].astype(np.float32)
    a = f[H:, :, 0:1].astype(np.float32) / 255
    return c + 128 * (1 - a)


def main():
    a = sys.argv[1:]
    if not a:
        print(__doc__)
        sys.exit(2)
    path = a[0]
    ref = a[a.index('--ref') + 1] if '--ref' in a else 'src/assets/clips/idle.mp4'
    start_only, end_only = '--start-only' in a, '--end-only' in a
    errors, warns = [], []
    info = probe(path)
    v = [s for s in info['streams'] if s['codec_type'] == 'video']
    if len(v) != 1:
        errors.append('serve esattamente una traccia video')
        v = v or [{}]
    s = v[0]
    if any(st['codec_type'] == 'audio' for st in info['streams']):
        errors.append('traccia audio presente: rimuoverla (-an)')
    if s.get('codec_name') != 'h264':
        errors.append(f"codec {s.get('codec_name')} ≠ h264")
    if s.get('profile') not in ('High', 'Main', 'Constrained Baseline'):
        errors.append(f"profilo {s.get('profile')} non supportato")
    if s.get('pix_fmt') != 'yuv420p':
        errors.append(f"pix_fmt {s.get('pix_fmt')} ≠ yuv420p")
    if (s.get('width'), s.get('height')) != (W, 2 * H):
        errors.append(f"risoluzione {s.get('width')}x{s.get('height')} ≠ {W}x{2*H}")
    num, den = map(int, s.get('r_frame_rate', '0/1').split('/'))
    if den == 0 or abs(num / den - FPS) > 0.01:
        errors.append(f"frame rate {s.get('r_frame_rate')} ≠ {FPS}")
    dur = float(info['format'].get('duration', 0))
    if not 2.0 <= dur <= 10.0:
        warns.append(f'durata {dur:.2f} s fuori dall\'intervallo consigliato 3–6 s')
    with open(path, 'rb') as fh:
        head = fh.read(1 << 16)
    if head.find(b'moov') < 0 or (head.find(b'mdat') >= 0 and head.find(b'moov') > head.find(b'mdat')):
        errors.append('atomo moov non all\'inizio: ricodificare con -movflags +faststart')
    if errors:
        report(path, errors, warns)

    first, last = frames(path, 'first'), frames(path, 'last')
    for name, f in (('primo', first), ('ultimo', last)):
        m = f[H:].astype(np.int16)
        if np.abs(m[..., 0] - m[..., 1]).mean() > 2 or np.abs(m[..., 0] - m[..., 2]).mean() > 2:
            errors.append(f'{name} fotogramma: la metà inferiore non è una maschera in scala di grigi')
        # bordo alto e lati (il basso può essere tagliato dal personaggio, a sinistra può affacciarsi nell'intro)
        border = np.concatenate([m[:8, :, 0].ravel(), m[:, -8:, 0].ravel()])
        if border.mean() > 8:
            warns.append(f'{name} fotogramma: maschera non trasparente sui bordi (media {border.mean():.1f})')
        col = f[:H].astype(np.int16)
        a = m[..., 0:1]
        if (col - a > 6).mean() > 0.002:
            errors.append(f'{name} fotogramma: colore non premoltiplicato (rgb > alfa)')
    master = composite(frames(ref, 'first'))
    d_first = float(np.abs(composite(first) - master).mean())
    d_last = float(np.abs(composite(last) - master).mean())
    if not end_only and d_first > MAX_POSE_DIFF:
        errors.append(f'il primo fotogramma non è la posa master (differenza {d_first:.2f} > {MAX_POSE_DIFF})')
    if not start_only and d_last > MAX_POSE_DIFF:
        errors.append(f"l'ultimo fotogramma non è la posa master (differenza {d_last:.2f} > {MAX_POSE_DIFF})")
    print(f'posa master: Δ primo {d_first:.2f} · Δ ultimo {d_last:.2f} (soglia {MAX_POSE_DIFF})')
    report(path, errors, warns)


def report(path, errors, warns):
    for w in warns:
        print('AVVISO ', w)
    for e in errors:
        print('ERRORE ', e)
    print(('NON COMPATIBILE' if errors else 'COMPATIBILE') + f'  {path}')
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
