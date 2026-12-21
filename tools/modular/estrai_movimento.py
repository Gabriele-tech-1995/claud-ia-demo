"""
Estrae dai video approvati di Claudia un riferimento di movimento per l'avatar 3D modulare.

Tutto in locale (MediaPipe Tasks, Apache 2.0): nessun file esce dal computer.
Per ogni fotogramma della metà a colori della clip (layout impilato colore/maschera):
  - 52 coefficienti del volto (stessi nomi ARKit) + matrice di rotazione della testa;
  - 33 punti del corpo in coordinate «mondo» (metri, origine al bacino);
  - affidabilità (visibility) dei punti, per scartare i tratti incerti.

Uso:
  python tools/modular/estrai_movimento.py <cartella modelli .task> <clip.mp4>... --out examples/modular/motion
I modelli (face_landmarker.task, pose_landmarker_heavy.task) si scaricano da storage.googleapis.com/mediapipe-models.
"""
import argparse, json, os, sys
import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions

# coefficienti del volto che l'avatar usa (gli altri restano a 0 e non si salvano)
FACE_KEYS = [
    'eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight',
    'eyeLookUpLeft', 'eyeLookUpRight', 'eyeLookDownLeft', 'eyeLookDownRight',
    'eyeLookInLeft', 'eyeLookInRight', 'eyeLookOutLeft', 'eyeLookOutRight',
    'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight', 'browDownLeft', 'browDownRight',
    'mouthSmileLeft', 'mouthSmileRight', 'jawOpen', 'mouthClose', 'mouthFunnel', 'mouthPucker',
    'mouthPressLeft', 'mouthPressRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthStretchLeft', 'mouthStretchRight',
    'mouthUpperUpLeft', 'mouthUpperUpRight', 'mouthLowerDownLeft', 'mouthLowerDownRight', 'cheekSquintLeft', 'cheekSquintRight',
]
# punti del corpo che servono al busto, alla testa e alle braccia (indici MediaPipe Pose)
POSE_IDX = list(range(0, 25))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('models')
    ap.add_argument('clips', nargs='+')
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    for path in a.clips:
        name = os.path.splitext(os.path.basename(path))[0]
        face = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=os.path.join(a.models, 'face.task')),
            running_mode=vision.RunningMode.VIDEO, output_face_blendshapes=True,
            output_facial_transformation_matrixes=True, num_faces=1))
        pose = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=os.path.join(a.models, 'pose.task')),
            running_mode=vision.RunningMode.VIDEO, num_poses=1))
        cap = cv2.VideoCapture(path)
        fps = cap.get(cv2.CAP_PROP_FPS) or 24
        frames, i, miss_f, miss_p = [], 0, 0, 0
        while True:
            ok, im = cap.read()
            if not ok:
                break
            h = im.shape[0] // 2
            rgb = cv2.cvtColor(im[:h], cv2.COLOR_BGR2RGB)
            img = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb))
            ts = int(i * 1000 / fps)
            fr = {}
            rf = face.detect_for_video(img, ts)
            if rf.face_blendshapes:
                bs = {c.category_name: c.score for c in rf.face_blendshapes[0]}
                fr['f'] = [round(bs.get(k, 0.0), 3) for k in FACE_KEYS]
                m = np.array(rf.facial_transformation_matrixes[0])[:3, :3]
                fr['h'] = [round(float(v), 4) for v in m.flatten()]
            else:
                miss_f += 1
            rp = pose.detect_for_video(img, ts)
            if rp.pose_world_landmarks:
                w = rp.pose_world_landmarks[0]
                fr['p'] = [[round(w[j].x, 4), round(w[j].y, 4), round(w[j].z, 4)] for j in POSE_IDX]
                fr['v'] = [round(w[j].visibility or 0, 2) for j in POSE_IDX]
            else:
                miss_p += 1
            frames.append(fr)
            i += 1
        cap.release()
        out = {'clip': name, 'fps': fps, 'faceKeys': FACE_KEYS, 'poseIdx': POSE_IDX, 'frames': frames,
               'source': 'MediaPipe Tasks (locale) sulla clip approvata ' + os.path.basename(path)}
        with open(os.path.join(a.out, name + '.json'), 'w') as fh:
            json.dump(out, fh, separators=(',', ':'))
        print(f'{name}: {i} fotogrammi, volto mancante {miss_f}, corpo mancante {miss_p}', file=sys.stderr)


if __name__ == '__main__':
    main()
