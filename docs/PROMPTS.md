# Prompt usati

Prompt **reali** usati su Figma Weave per la direzione A «Cinema», nell'ordine di produzione. Sono in inglese perché i modelli rendono meglio così.
Le «reference photos» sono le 4 fotografie fornite dal committente: non sono incluse nel repository.

Costi indicativi: circa 10 crediti per un'immagine Nano Banana 3, circa 55 per una clip Kling.

## 1. Concept (12 stili)

Stesso prompt di base per tutti; cambia solo il blocco STYLE. Input: 3 fotografie di riferimento. Uscita: 1 immagine con figura intera e primo piano.

### C01 · 3D cinematografico (base della direzione A)

```text
Character concept art. The reference photos all show the same real woman. Design an original CARTOON character who is instantly recognizable as her: long oval face, high cheekbones, defined slightly pointed chin, strong dark full arched eyebrows (key trait), warm dark-brown almond eyes, straight slim nose, wide bright open smile showing the upper teeth (key trait), light olive skin with a few freckles, dark-brown hair with honey-hazel highlights and a clean centre part. She is the elegant, authoritative yet warm CEO of a Mediterranean wellness brand born from the olive tree; she must look adult, sophisticated and kind, never childish. STYLE: high-end cinematic 3D feature-animation character, adult proportions about 1:7 heads, stylized but grounded anatomy, soft subsurface-scattering skin, sculpted hair locks with long soft waves, eyes only slightly enlarged. OUTFIT: fluid olive-green silk wrap dress, thin gold hoop earrings, steel watch on left wrist. LAYOUT: on the left the full-body figure in a relaxed confident pose (weight on one leg, hands loosely joined at the waist); on the right a large head-and-shoulders close-up with her signature open smile. Plain warm linen-white background, soft even light. No text, no letters, no logos, no watermark, no other people.
```

## 2. Affinamento della direzione A

Input: i concept scelti e le fotografie (5 immagini).

### A1 · abito a portafoglio



Impostazioni: `model=Nano Banana 3`, `aspect_ratio=4:3`, `resolution=2K`, `thinking_level=high`

```text
Refine this character design for a high-end CINEMATIC 3D ANIMATED FEATURE. Image 1 and 2 are the previous concepts, images 3-5 are photos of the real woman: keep her exact likeness (long oval face, high cheekbones, defined chin, strong full dark arched eyebrows, warm dark-brown almond eyes, straight slim nose, wide open smile with upper teeth, light olive skin with freckles, dark-brown hair with honey highlights, centre part). Push the stylization beyond image 1 (which is too photographic): proportions about 1:6.5 heads, simplified sculpted planes on cheeks and nose like image 2, hair as sculpted soft wavy clumps (not photographic strands), eyes about 15% larger with bright catchlights, soft subsurface skin, appealing adult elegance, never childish. OUTFIT: fluid olive-green silk wrap dress with a fine embroidered band of tiny golden olive leaves along the neckline, thin gold hoop earrings, steel watch on her left wrist. LAYOUT: left, full-body figure standing in a relaxed elegant pose (weight on one leg, hands loosely joined at the waist); right, large head-and-shoulders close-up with her open smile. Plain warm linen-white background, soft studio light. No text, no logos, no watermark.
```


### A2 · versione palco



Impostazioni: `model=Nano Banana 3`, `aspect_ratio=4:3`, `resolution=2K`, `thinking_level=high`

```text
Refine this character design for a high-end CINEMATIC 3D ANIMATED FEATURE, variant 'on stage'. Image 1 and 2 are the previous concepts, images 3-5 are photos of the real woman: keep her exact likeness (long oval face, high cheekbones, defined chin, strong full dark arched eyebrows, warm dark-brown almond eyes, straight slim nose, wide open smile with upper teeth, light olive skin with freckles, dark-brown hair with honey highlights, centre part). Stylize beyond image 1 (too photographic): proportions about 1:6.5 heads, sculpted simplified planes like image 2, eyes about 15% larger with catchlights, soft subsurface skin, adult elegance. HAIR: pulled back into a low soft knot with a few loose face-framing strands. OUTFIT: sculptural black sleeveless dress with a textured knit surface (inspired by photo 3), fine gold choker with a single small gold olive-leaf pendant, gold sculptural earrings, steel watch on her left wrist. LAYOUT: left, full-body figure standing in a relaxed elegant pose (weight on one leg, hands loosely joined at the waist); right, large head-and-shoulders close-up with her open smile. Plain warm linen-white background, soft studio light. No text, no logos, no watermark.
```


### A3 · più stilizzata



Impostazioni: `model=Nano Banana 3`, `aspect_ratio=4:3`, `resolution=2K`, `thinking_level=high`

```text
Refine this character design for a high-end CINEMATIC 3D ANIMATED FEATURE, more stylized variant. Image 1 and 2 are the previous concepts, images 3-5 are photos of the real woman: keep her likeness (long oval face, high cheekbones, defined chin, strong full dark arched eyebrows, warm dark-brown almond eyes, straight slim nose, wide open smile with upper teeth, light olive skin with freckles, dark-brown hair with honey highlights, centre part). Stronger stylization: proportions about 1:6 heads, slightly larger head and eyes, elegant long neck, graceful tapered limbs, sculpted hair with big soft waves and clear silhouette, clean appealing shapes, soft subsurface skin, still adult and sophisticated. OUTFIT: emerald pleated flowing midi dress (inspired by photo 4) with thin straps, delicate gold olive-branch earrings, steel watch on her left wrist. LAYOUT: left, full-body figure standing in a relaxed elegant pose (weight on one leg, hands loosely joined at the waist); right, large head-and-shoulders close-up with her open smile. Plain warm linen-white background, soft studio light. No text, no logos, no watermark.
```


## 3. Schede del personaggio

Input: il personaggio scelto e le fotografie.

### Turnaround



Impostazioni: `model=Nano Banana 3`, `aspect_ratio=16:9`, `resolution=2K`, `thinking_level=high`

```text
Professional CHARACTER TURNAROUND SHEET of exactly the character in image 1 (same face, hair, olive-green silk wrap dress with golden olive-leaf embroidery at the neckline, gold hoops, steel watch on left wrist, tan sandals), cinematic 3D animated-feature style. Keep the likeness to the real woman in images 2-3. Correction: eyes slightly less wide, relaxed upper lids, calm warm gaze. Top row, five full-body views at identical scale and height, neutral standing pose with arms relaxed slightly away from the body: front, three-quarter front, side profile, three-quarter back, back. Bottom row: the same five views as solid dark silhouettes. Even studio lighting, plain warm light-grey background, orthographic-like consistent proportions, clean model sheet layout. No text, no labels, no logos, no watermark.
```


### Espressioni



Impostazioni: `model=Nano Banana 3`, `aspect_ratio=16:9`, `resolution=2K`, `thinking_level=high`

```text
Professional FACIAL EXPRESSION SHEET of exactly the character in image 1 (cinematic 3D animated-feature style, same face, hair, gold hoops, olive-green neckline with golden olive-leaf embroidery). Keep the likeness to the real woman in images 2-3; eyes slightly less wide than image 1, relaxed upper lids. Grid of 8 head-and-shoulders portraits at identical scale, 4 columns x 2 rows: 1 calm resting smile with closed lips; 2 big warm open smile showing upper teeth; 3 attentive listening, head tilted, one brow slightly raised; 4 thinking, eyes looking up to the side, lips pressed, finger lightly touching chin; 5 speaking mid-word, mouth half open, engaged; 6 apologetic uncertainty, brows raised inward, small regretful smile; 7 gentle surprise, eyebrows up, mouth softly open; 8 laughing with eyes closed. Subtle, elegant, adult acting (not cartoonish exaggeration). Plain warm light-grey background, even studio light. No text, no labels, no logos, no watermark.
```


### Pose e gesti



Impostazioni: `model=Nano Banana 3`, `aspect_ratio=16:9`, `resolution=2K`, `thinking_level=high`

```text
Professional POSE AND SIGNATURE GESTURE SHEET of exactly the character in image 1 (cinematic 3D animated-feature style, same face, hair, olive-green silk wrap dress with golden olive-leaf embroidery, gold hoops, steel watch on left wrist). Keep the likeness to the real woman in images 2-3; eyes slightly less wide than image 1. Grid of 8 full-body poses at identical scale, 4 columns x 2 rows, elegant economical adult body language: 1 rest pose, weight on one leg, hands loosely joined at the waist; 2 greeting: open hand raised at shoulder height, fingers together, gentle wave, head nodding; 3 signature 'olive leaf' gesture: thumb and index finger delicately pinched as if holding a small leaf, then offering with palm up toward the viewer; 4 thinking: index finger touching chin, eyes up; 5 listening: slight lean forward, head tilted, hands joined; 6 explaining: one open palm turned up at waist height; 7 apologetic shrug: both palms up at waist height, shoulders slightly raised, kind smile; 8 spontaneous: tucking a strand of hair behind her ear while laughing. Clear readable silhouettes, plain warm light-grey background, even studio light. No text, no labels, no logos, no watermark.
```


### Costume e palette



Impostazioni: `model=Nano Banana 3`, `aspect_ratio=16:9`, `resolution=2K`, `thinking_level=high`

```text
Professional COSTUME, MATERIALS AND COLOUR PALETTE sheet for exactly the character in image 1 (cinematic 3D animated-feature style). Layout: on the left a large three-quarter portrait from the waist up, smiling; on the right neatly arranged close-up detail renders: the golden olive-leaf embroidery band of the neckline, the olive-green silk fabric with its sheen and drape, the gold hoop earring, the steel wristwatch, the tan leather sandal, a lock of her dark-brown hair with honey highlights, an eye close-up showing the warm dark-brown iris; along the bottom a row of 8 flat colour swatch circles sampled from the character (olive green, deep olive shadow, gold, skin light, skin shadow, hair dark brown, hair honey highlight, linen white). Plain warm light-grey background, even light. No text, no numbers, no labels, no logos, no watermark.
```


## 4. Posa master e affaccio

### Posa master, prima versione

Sfondo blu pieno per il chroma key, mani giunte, inquadratura fissa.

Impostazioni: `model=Nano Banana 3`, `aspect_ratio=9:16`, `resolution=2K`, `thinking_level=high`

```text
ANIMATION MASTER KEYFRAME of exactly the character in image 1 (cinematic 3D animated-feature style, same face, hair, olive-green silk wrap dress with golden olive-leaf embroidery, gold hoops, steel watch on left wrist). Keep the likeness to the real woman in images 2-3; eyes slightly less wide than image 1, calm warm gaze straight at the camera, gentle closed-lip smile. Framing: vertical medium-long shot from the top of the head to just below the knees, character centred, full hair silhouette and both hands clearly visible and separated from the body, rest pose: weight on one leg, hands loosely joined in front of the waist. Background: perfectly flat uniform pure chroma blue (#0047FF) with no gradient, no floor, no shadow, no props. Soft cinematic key light from the front left, subtle rim light, no blue spill on the character. No text, no logos, no watermark.
```


### Posa master, versione finale (volto ridisegnato)

Input: la posa precedente (immagine 1) e le fotografie (2–4). Cambia SOLO il volto, tutto il resto resta allineato al pixel.

Impostazioni: `model=Nano Banana 3`, `aspect_ratio=9:16`, `resolution=2K`, `thinking_level=high`

```text
ANIMATION MASTER KEYFRAME. Keep EXACTLY the same framing, camera, scale, position in frame, body pose (standing, hands loosely joined in front of the waist), hair silhouette and the flat uniform pure chroma blue (#0047FF) background of image 1, so that it can replace image 1 frame-for-frame. Redesign ONLY the face, for a much closer likeness to the real woman in images 2-4: long oval face with a longer midface; eyes about 20% smaller than image 1 (natural almond eyes, warm dark brown, NOT big cartoon eyes); a longer, straight, slim nose with a clearly defined bridge; strong full dark eyebrows, straighter and flatter, with a clean short arch at the tail; high cheekbones; defined, slightly pointed chin; warm closed-lip smile. Keep the stylised cinematic 3D animated-feature rendering (sculpted simplified planes, soft subsurface skin), adult and elegant. Keep the long dark-brown wavy hair with centre part and soft lighter ends, gold hoop earrings, steel watch on the left wrist. Dress: same wrap dress cut and length, but a warmer, deeper, more saturated olive-green silk, with the fine embroidered band of tiny golden olive leaves along the neckline. Lighting: warm key light from the front left plus a soft warm rim light on hair and shoulders; no blue spill on the character; no shadow on the background. No text, no logos, no watermark.
```


### Affaccio (primo fotogramma dell'ingresso)

Input: la posa master finale.

Impostazioni: `model=Nano Banana 3`, `aspect_ratio=9:16`, `resolution=2K`, `thinking_level=high`

```text
Same exact scene, camera, framing, scale and lighting as image 1 (flat uniform pure chroma blue #0047FF background, same animated woman with exactly the same face, hair, olive-green wrap dress, same size in frame). New moment: she is peeking into the frame from the LEFT edge: only her head, one shoulder and her right hand are visible, she leans in sideways from behind the left frame border, head tilted, curious playful warm smile looking at the viewer, her right hand's fingers curled around the left frame edge as if holding the edge of a door; the rest of her body is outside the frame to the left. The rest of the frame is empty flat blue. No text, no watermark, no shadow on the background.
```


## 5. Clip animate (Kling, «primo e ultimo fotogramma»)

Per tutte, salvo dove indicato: **primo fotogramma = ultimo fotogramma = posa master finale**. Uscita 1080×1920, 24 fps, 5 s.

### intro · ingresso

Primo fotogramma: affaccio. Ultimo fotogramma: posa master.

Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, flat pure blue background stays perfectly uniform. The animated woman, who was peeking in from behind the left edge holding it with her hand, gives a playful curious look, lets go of the edge and steps out gracefully from behind it into the centre of the frame with a light natural walk, hair swinging with follow-through, a small happy bounce as she arrives, then she settles with slow-in into exactly the final rest pose: standing centred facing the viewer, hands loosely joined, warm closed-lip smile. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, extra people, text, distorted hands, extra fingers, morphing face, face change, bigger eyes, flicker, duplicate character
```


### greet · saluto



Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, no camera movement, flat pure blue background stays perfectly uniform. The animated woman greets the viewer warmly: small anticipation dip of the shoulders, she raises her right hand to shoulder height in a relaxed open-palm wave (two gentle waves following an arc), a slight head nod and brighter smile, eyebrows lift softly, hair sways with natural follow-through, then the hand eases back down with slow-out and she settles into exactly the starting rest pose with hands joined. Elegant, adult, natural timing, feature-film character acting, no talking. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, shadows on background, extra people, text, distorted hands, extra fingers, morphing face, face change, bigger eyes, flicker
```


### idle · riposo



Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, flat pure blue background stays perfectly uniform. Idle at rest: the animated woman stands calmly with hands joined, natural visible breathing, one slow natural blink, a gentle weight shift from one leg to the other, her eyes glance softly to the side and come back to the viewer, a slight relaxed head tilt that returns, a soft warm smile. Calm and elegant, no gestures. Ends in exactly the starting pose. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, talking, big gestures, extra people, text, distorted hands, morphing face, face change, bigger eyes, flicker
```


### listen · ascolto



Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, flat pure blue background stays perfectly uniform. Active listening: the animated woman leans very slightly forward, tilts her head gently to one side with an attentive look and one eyebrow softly raised, gives two small understanding nods, mouth closed in a gentle smile, hands stay joined. Calm, warm, attentive. Then she returns smoothly to exactly the starting rest pose. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, talking, big gestures, extra people, text, distorted hands, morphing face, face change, bigger eyes, flicker
```


### think · riflessione



Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, flat pure blue background stays perfectly uniform. Thinking, clearly readable: within the first second the animated woman raises her right hand and rests her index finger on her chin, then HOLDS this thinking pose for about three seconds: eyes look up and to the side, eyebrows slightly knit, lips pressed in a small thoughtful pout, a slow small head tilt. Only in the last second the hand comes back down with slow-out and she settles in exactly the starting rest pose with hands joined. Elegant, adult, no talking. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, talking, extra people, text, distorted hands, extra fingers, morphing face, face change, bigger eyes, flicker
```


### talk · parlato 1



Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, no camera movement, flat pure blue background stays perfectly uniform. The animated woman talks calmly and warmly to the viewer as if explaining something: natural speaking mouth movement, small head nods and tilts, expressive eyebrows, one hand opens gently to an open palm at waist height to underline a point and returns, subtle breathing, hair follows through softly. Measured, elegant, adult body language, not hyperactive. Ends in exactly the starting rest pose with hands joined and mouth closed in a gentle smile. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, shadows on background, extra people, text, distorted hands, extra fingers, morphing face, face change, bigger eyes, flicker, exaggerated gestures
```


### talk2 · parlato 2



Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, flat pure blue background stays perfectly uniform. The animated woman talks warmly to the viewer, explaining with natural speaking mouth movement, expressive eyebrows, a small head tilt, and her left hand (with the watch) opens gently toward the viewer at waist height, then a short smile pause, a nod, and she returns to exactly the starting rest pose with hands joined and mouth closed. Measured, elegant, not hyperactive. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, extra people, text, distorted hands, extra fingers, morphing face, face change, bigger eyes, flicker, exaggerated gestures
```


### uncertain · incertezza



Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, flat pure blue background stays perfectly uniform. Kind uncertainty, clearly readable: within the first second the animated woman gives an apologetic shrug: shoulders lift visibly, both palms turn up at waist height, inner eyebrows raise, a small regretful but warm smile and a gentle head tilt; she HOLDS this shrug for about two and a half seconds, then in the last second brings her hands back together and settles in exactly the starting rest pose. Elegant, sincere, adult, no talking. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, talking, extra people, text, distorted hands, extra fingers, morphing face, face change, bigger eyes, flicker, exaggerated
```


### foglia · gesto firma



Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, flat pure blue background stays perfectly uniform. Signature gesture: the animated woman lifts her right hand in front of her chest with thumb and index finger delicately pinched together as if holding a tiny olive leaf, looks at it with a fond smile, then opens the hand into an open palm offered toward the viewer with a warm look into the camera, then the hand returns and she settles in exactly the starting rest pose with hands joined. Graceful arcs, elegant, adult, no talking. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, talking, extra people, text, distorted hands, extra fingers, morphing face, face change, bigger eyes, flicker
```


### goodbye · congedo

Solo primo fotogramma (posa master): l'ultima scena è il fondo blu vuoto.

Impostazioni: `model=Kling O1 Pro`, `duration=5`, `cfg_scale=0.5`

```text
Static locked-off camera, flat pure blue background stays perfectly uniform. Goodbye: the animated woman smiles warmly, places her right hand briefly on her heart with a small grateful nod, then gives a light little wave goodbye with the open hand, then turns gracefully toward her left and walks out of frame to the left with natural gait and hair following through, leaving only the empty blue background for the last second. Her face stays exactly the same throughout.
```

Prompt negativo:

```text
camera movement, zoom, background change, extra people, text, distorted hands, extra fingers, morphing face, face change, bigger eyes, flicker
```

