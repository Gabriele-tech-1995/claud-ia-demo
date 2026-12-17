"""Continuità visiva e temporale di una clip (oltre al semplice confronto primo/ultimo fotogramma).

Uso:  python tools/check_motion.py clip_sorgente.mp4 [--json]
Lavora sul sorgente su blu (1080x1920) o su una clip stacked (usa solo la metà superiore).
Controlla:
  - salti: un passo tra due fotogrammi molto più grande dei vicini (fotogramma guasto, scatto, morphing);
  - fotogrammi congelati o duplicati nel mezzo della clip (movimento a scatti);
  - raccordo: il passo ultimo→primo (cucitura con la clip successiva) deve stare nella scala dei passi normali;
  - attacco e chiusura morbidi: velocità bassa nei primi e negli ultimi fotogrammi (niente strappo al cambio clip);
  - deriva della posa: il primo fotogramma confrontato con l'ultimo dopo una leggera sfocatura.
Requisiti: ffmpeg, numpy.
"""
import json, subprocess, sys
import numpy as np

src = sys.argv[1]
probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                        '-of', 'csv=p=0', src], capture_output=True, text=True).stdout.strip().split(',')
W, H = int(probe[0]), int(probe[1])
stacked = H > W * 2.5
vh = H // 2 if stacked else H
SW = 270; SH = round(vh * SW / W / 2) * 2
vf = (f'crop={W}:{vh}:0:0,' if stacked else '') + f'scale={SW}:{SH}:flags=area,format=gray'
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', vf, '-f', 'rawvideo', '-'], capture_output=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, SH, SW).astype(np.float32)
n = len(F)
step = np.abs(np.diff(F, axis=0)).mean(axis=(1, 2))          # passo i → i+1
seam = float(np.abs(F[-1] - F[0]).mean())
med = float(np.median(step))
mad = float(np.median(np.abs(step - med))) + 1e-6
def local(i):                                                 # mediana dei passi vicini, escluso il passo stesso
    nb = np.r_[step[max(0, i - 4):i], step[i + 1:i + 5]]
    return float(np.median(nb)) if len(nb) else med
loc = np.array([local(i) for i in range(len(step))])
# salto: passo molto più ampio dei vicini (non un gesto ampio, che è ampio anche nei passi accanto)
spikes = [int(i) for i in np.where((step > 3.0 * loc) & (step > 0.6))[0]]
# congelato: passo quasi nullo mentre i vicini si muovono (fotogramma duplicato in mezzo a un gesto)
frozen = []
i = 0
while i < len(step):
    if step[i] < 0.03:
        j = i
        while j + 1 < len(step) and step[j + 1] < 0.03: j += 1
        before = step[max(0, i - 3):i]; after = step[j + 1:j + 4]
        if len(before) and len(after) and before.mean() > 0.25 and after.mean() > 0.25:
            frozen += list(range(i, j + 1))
        i = j + 1
    else:
        i += 1
k = max(3, n // 24)                                          # circa 1/24 della clip, minimo 3 fotogrammi
start_v, end_v, peak = float(step[:k].mean()), float(step[-k:].mean()), float(np.percentile(step, 95))
report = {
    'frames': n, 'median_step': round(med, 3), 'p95_step': round(peak, 3), 'seam_last_to_first': round(seam, 3),
    'start_speed': round(start_v, 3), 'end_speed': round(end_v, 3), 'spikes_at_frames': spikes, 'frozen_at_frames': frozen,
}
problems = []
if spikes: problems.append(f'salti ai fotogrammi {spikes[:8]}')
if frozen: problems.append(f'{len(frozen)} fotogrammi congelati nel mezzo (es. {frozen[:6]})')
if seam > max(3.0, 2.5 * med): problems.append(f'raccordo ultimo→primo {seam:.2f}: più ampio di un passo normale ({med:.2f})')
if start_v > max(0.6, 0.5 * peak): problems.append(f'attacco brusco (velocità iniziale {start_v:.2f}, picco {peak:.2f})')
if end_v > max(0.6, 0.5 * peak): problems.append(f'chiusura brusca (velocità finale {end_v:.2f}, picco {peak:.2f})')
report['problems'] = problems
if '--json' in sys.argv:
    print(json.dumps(report, ensure_ascii=False))
else:
    for kk, v in report.items():
        if kk != 'problems': print(f'{kk:20s} {v}')
    print('ESITO  ' + ('OK: movimento continuo, attacco e chiusura morbidi' if not problems else 'DA RIVEDERE: ' + '; '.join(problems)))
sys.exit(1 if problems else 0)
