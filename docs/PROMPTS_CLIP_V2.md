# Prompt per rigenerare le clip di CLAUD-IA — versione 2 (gesti scanditi nel tempo)

Modello: Kling image-to-video, modalità **First & Last Frame** (Figma Weave) — impostazioni usate finora: `Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`.
Uscita: **1080 × 1920, 24 fps, 5 s**. Poi `tools/a_key.py` (serie standard 720 e HD 1080) e `tools/check_clip.py` (vedi [`CLIP_SPEC.md`](CLIP_SPEC.md)).
Costo indicativo: circa 55 crediti Weave per clip (10 clip ≈ 550 crediti), più 2–3 varianti per i gesti difficili.

> Le prime generazioni, con i prompt originali, sono in [`PROMPTS.md`](PROMPTS.md). Questa versione rende i gesti più ampi e leggibili.

## Regole che valgono per tutti i prompt

- I prompt sono in inglese perché Kling li segue in modo più fedele.
- Ogni prompt scandisce il tempo (0–1 s, 1–3 s…): senza tempi, con primo = ultimo fotogramma, il modello fa gesti minimi e vaghi.
- Il gesto va descritto in termini fisici (quale mano, a che altezza, palmo verso dove, quante volte), mai solo con il nome dell'azione.
- L'ultimo secondo è sempre riservato al ritorno nella posa master, così il raccordo resta invisibile.
- Se un risultato è ancora troppo timido, aggiungere `large, clearly readable gesture` e rigenerare 2–3 varianti, poi scegliere la migliore.
- **Abito:** i fotogrammi di partenza (`docs/reference/master_rest_blue.png`, `intro_peek_blue.png`) hanno l'abito **verde oliva**, quindi il prompt deve dire verde: se indicasse un altro colore, il modello lo cambierebbe a metà clip. Per un colore diverso si usa dopo `tools/recolor_dress.py`.
- **Generazione del 16/12/2026:** 2 varianti per clip, scelta la migliore per gesto, fluidità (nessuno scatto) e raccordo con la posa master. Scelte: intro A, idle B, listen A, think B, talk A, talk2 A, uncertain A, foglia A, goodbye B, greet (variante unica).

### Blocco fisso (da mettere in coda a ogni prompt)

```
Static locked-off camera, no zoom, no camera movement. Full figure stays in frame at the same scale.
Flat uniform pure blue background (#0043FA), no shadows, no gradients. Soft frontal lighting, unchanged exposure and color temperature.
Same woman, her face stays exactly the same throughout. Same olive-green silk wrap dress with a band of small golden olive-leaf embroidery along the neckline, knotted belt, gold hoop earrings, steel wristwatch on left wrist, long dark-brown wavy hair with centre part.
Smooth natural human motion, realistic anatomy, five fingers on each hand.
```

### Prompt negativo

```
camera movement, zoom, pan, cut, background change, shadows on background, blue clothing, extra fingers, deformed hands, blurry hands, morphing face, face change, bigger eyes, flicker, lighting change, text, watermark, extra people
```

Per le clip **senza parlato** (tutte tranne `talk` e `talk2`) aggiungere al negativo: `talking, mouth moving`.

---

## greet — Saluto
Primo e ultimo: `master_rest_blue.png`

```
A woman greets the viewer with a clear, friendly hand wave.
0–1s: she unclasps her hands and raises her right hand, open palm facing the camera, fingers together, up to the height of her face, elbow bent.
1–3.5s: she waves the raised hand side to side three times in a wide, clearly readable arc, smiling warmly with a small nod of the head, eyes on the camera.
3.5–5s: she lowers the hand smoothly back to her waist and clasps both hands in front of her waist again, gentle closed-mouth smile.
```

## goodbye — Congedo
Primo: `master_rest_blue.png` · Ultimo: fotogramma vuoto (solo sfondo blu)

```
A woman says goodbye and leaves the frame.
0–1s: she raises her right hand, open palm facing the camera, to shoulder height, smiling.
1–2.5s: she waves slowly side to side twice, a warm farewell, eyes on the camera.
2.5–5s: she lowers her hand, turns to her left and walks out of frame on the left side with a natural walk. The last frame shows only the empty blue background.
```

## intro — Ingresso
Primo: `intro_peek_blue.png` · Ultimo: `master_rest_blue.png`

Il bordo da cui si affaccia deve restare a x ≈ 102 px su 1080 (`PEEK_EDGE` in `src/config/claudia.ts`).

```
A woman peeks out from behind a vertical edge on the left side of the frame, then steps into view.
0–1.5s: only her head and shoulder lean out from the left edge; she looks at the camera with curiosity and a small smile.
1.5–4s: she steps fully out with natural steps and walks to the center of the frame, facing the camera.
4–5s: she stops, settles her weight evenly and clasps her hands in front of her waist, closed-mouth smile, eyes on the camera.
```

## idle — Riposo / micro-vita
Primo e ultimo: `master_rest_blue.png`

```
A woman stands calmly, alive but at rest. Hands stay clasped in front of her waist the whole time.
0–5s: subtle breathing in the chest and shoulders, one natural blink around 1.5s and another around 4s, a slight shift of weight from one foot to the other and back, a tiny tilt of the head and back to center. No hand gestures. Gentle closed-mouth smile, eyes on the camera.
```

## listen — Ascolto
Primo e ultimo: `master_rest_blue.png`

```
A woman listens attentively to someone speaking to her. Hands stay clasped in front of her waist.
0–1s: she tilts her head slightly to her right and her eyebrows lift a little with interest.
1–3.5s: she nods slowly twice, clearly visible, eyes fixed on the camera, lips closed with a soft attentive smile.
3.5–5s: her head returns to center, neutral attentive face.
```

## think — Riflessione
Primo e ultimo: `master_rest_blue.png`

```
A woman thinks about a question.
0–1s: she unclasps her hands and brings her right index finger to her chin; her left arm crosses under her chest supporting the right elbow.
1–3.5s: she looks up and to her right, eyebrows slightly furrowed, lips pressed together, a slow thoughtful tilt of the head; she holds the pose.
3.5–5s: her gaze returns to the camera with a small "got it" smile, she lowers her hands and clasps them in front of her waist again.
```

## talk — Parlato 1
Primo e ultimo: `master_rest_blue.png`

```
A woman explains something to the viewer in a natural, friendly way.
0–0.5s: she opens her mouth to start speaking and unclasps her hands.
0.5–4s: she talks continuously with natural lip movement, eyes on the camera; her hands make relaxed explanatory gestures in front of her chest: both palms open turning slightly upward, then her right hand making a small emphasizing movement. Small natural head movements.
4–5s: she finishes the sentence, closes her mouth, and clasps her hands in front of her waist again.
```

## talk2 — Parlato 2
Primo e ultimo: `master_rest_blue.png`

```
A woman speaks to the viewer, making a point.
0–0.5s: she opens her mouth to start speaking.
0.5–4s: she talks continuously with natural lip movement, eyes on the camera; her left hand rises to chest height, palm open toward the camera, as if listing a point, then her right hand joins with a gentle open gesture; she nods once for emphasis.
4–5s: she closes her mouth with a slight smile and clasps her hands in front of her waist again.
```

## uncertain — Incertezza
Primo e ultimo: `master_rest_blue.png`

```
A woman is unsure and doesn't know the answer.
0–1s: she unclasps her hands and turns both palms up at waist height, elbows close to her body.
1–3s: she shrugs both shoulders clearly, tilts her head to one side, raises her eyebrows and presses her lips together in a small apologetic grimace.
3–5s: shoulders drop, she gives a small sheepish smile and clasps her hands in front of her waist again.
```

## foglia — Gesto firma
Primo e ultimo: `master_rest_blue.png`

Gesto firma definito nella tavola delle pose (fase 2): pizzicare una piccola foglia d'ulivo immaginaria e offrirla a palmo aperto.

```
A woman makes her graceful signature gesture: offering a tiny imaginary olive leaf.
0–1.5s: she unclasps her hands and lifts her right hand in front of her chest, thumb and index finger delicately pinched together as if holding a tiny olive leaf; she looks at it with a fond smile.
1.5–3.5s: she opens the hand into an open palm, palm up, and offers it toward the camera at chest height, with a warm look into the camera and a small nod.
3.5–5s: she lowers her hand and clasps both hands in front of her waist again.
```

---

## Clip aggiuntive (terza tornata, 16/12/2026)

Servono a ridurre le ripetizioni: il parlato sceglie a caso tra 4 clip, la micro-vita tra 2 riposi e l'ascolto alterna ascolto e cenno di conferma. Nessuna clip ripete la precedente.

### talk3 — Parlato 3
Primo e ultimo: `master_rest_blue.png`

```
A woman explains something to the viewer, warm and engaged.
0–0.5s: she opens her mouth to start speaking and unclasps her hands.
0.5–4s: she talks continuously with natural lip movement, eyes on the camera; her right hand rises to chest height, palm open and slightly up, making two small rhythmic beats as she stresses words, then both hands come together briefly in front of her chest, fingertips lightly touching; a small tilt of the head and a warm smile between words.
4–5s: she finishes the sentence, closes her mouth, and clasps her hands in front of her waist again.
```

### talk4 — Parlato 4
Primo e ultimo: `master_rest_blue.png`

```
A woman speaks to the viewer, presenting an idea.
0–0.5s: she opens her mouth to start speaking and unclasps her hands.
0.5–4s: she talks continuously with natural lip movement, eyes on the camera; her left hand opens outward to her side at waist height, palm up, as if presenting something, then returns; she nods gently twice while speaking and her eyebrows lift with enthusiasm.
4–5s: she closes her mouth with a friendly smile and clasps her hands in front of her waist again.
```

### idle2 — Riposo 2 (sguardo)
Primo e ultimo: `master_rest_blue.png`

```
A woman stands calmly at rest, relaxed and present. Hands stay clasped in front of her waist the whole time.
0–2s: she takes a slow relaxed breath, shoulders rising slightly and settling.
2–3.5s: her eyes glance briefly to her left, as if noticing something, then return to the camera; one natural blink.
3.5–5s: her closed-mouth smile warms slightly, head back to center, perfectly still. No hand gestures.
```

### nod — Conferma
Primo e ultimo: `master_rest_blue.png`

```
A woman acknowledges what she just heard with a clear, warm confirmation. Hands stay clasped in front of her waist.
0–1s: her eyebrows lift slightly and her smile widens.
1–3.5s: she nods clearly twice, a confident 'yes, understood' nod, eyes on the camera, closed-mouth smile.
3.5–5s: her head returns to center and she settles, gentle closed-mouth smile.
```
