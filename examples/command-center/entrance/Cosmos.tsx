/**
 * Lo spazio e il pianeta Evergreen, disegnati in modo procedurale su canvas (nessuna immagine esterna).
 * Il pianeta è una vera sfera: continenti e nuvole nascono da rumore frattale calcolato sulla superficie
 * sferica, quindi si comprimono verso l'orizzonte come su un globo reale; la luce arriva da dietro, radente,
 * come in un'alba vista dall'orbita. Si disegna una volta (e a ogni ridimensionamento), poi è un'immagine ferma:
 * nessun costo durante le animazioni.
 */
import { useEffect, useRef } from 'react';

/* ── rumore frattale 3D (value noise), deterministico ── */
const P = new Uint8Array(512);
(() => {
  let s = 20261216;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
})();
const fade = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
  const h = (i: number, j: number, k: number) => P[P[P[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)] / 255;
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
function fbm(x: number, y: number, z: number, octaves: number) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x, y, z);
    norm += amp;
    x *= 2.03; y *= 2.03; z *= 2.03;
    amp *= 0.5;
  }
  return sum / norm;
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** disegna la calotta visibile del pianeta: centro (cx, cy) e raggio R in pixel CSS */
function paintPlanet(canvas: HTMLCanvasElement, W: number, H: number, cx: number, cy: number, R: number) {
  const scale = Math.min(1, 900 / Math.max(W, 1)) * (W < 600 ? 1.5 : 1);
  const w = Math.max(1, Math.round(W * scale));
  const h = Math.max(1, Math.round(H * scale));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const tilt = 0.95, ct = Math.cos(tilt), st = Math.sin(tilt);
  const y0 = Math.max(0, Math.floor((cy - R) * scale) - 1);

  for (let py = y0; py < h; py++) {
    const dy = (py / scale - cy) / R;
    for (let px = 0; px < w; px++) {
      const dx = (px / scale - cx) / R;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 1) continue;
      const nz = Math.sqrt(1 - d2);
      // punto sulla sfera, ruotato per portare in vista una zona "abitata"
      const sx = dx, sy = dy * ct - nz * st, sz = dy * st + nz * ct;

      const continents = fbm(sx * 2.1 + 3.7, sy * 2.1 - 1.2, sz * 2.1 + 5.1, 5);
      const land = smooth(0.5, 0.56, continents);
      const relief = fbm(sx * 7.5 + 9.1, sy * 7.5 + 2.3, sz * 7.5 - 4.4, 3);
      const clouds = smooth(0.54, 0.76, fbm(sx * 3.3 - 6.2, sy * 5.2 + 8.8, sz * 3.3 + 1.7, 4)) * 0.8;

      // mare profondo verde-nero, terre nei verdi Evergreen (#315f23 è il tono medio)
      let r = 5 + 8 * relief, g = 30 + 26 * relief, b = 20 + 16 * relief;
      if (land > 0) {
        const hi = smooth(0.56, 0.74, continents);
        const lr = 30 + 42 * hi + 22 * relief, lg = 74 + 62 * hi + 26 * relief, lb = 26 + 26 * hi + 10 * relief;
        r += (lr - r) * land; g += (lg - g) * land; b += (lb - b) * land;
      }
      // luce radente da dietro il pianeta, più intensa dove sorge il sole (alle spalle di Claudia)
      const sun = Math.exp(-((dx - 0.07) * (dx - 0.07)) / 0.2);
      const lambert = Math.max(0, -0.8 * dy - 0.58 * nz);
      const lit = 0.13 + lambert * (0.42 + 0.9 * sun);
      r *= lit; g *= lit; b *= lit;
      // riflesso del sole sul mare, vicino all'orizzonte
      const glint = (1 - land) * Math.pow(1 - nz, 9) * sun * 150;
      r += glint; g += glint; b += glint * 0.85;
      // nuvole
      const cl = clouds * (0.25 + lambert * (0.6 + 0.8 * sun));
      r += (235 - r) * cl * 0.72; g += (250 - g) * cl * 0.72; b += (232 - b) * cl * 0.72;
      // foschia atmosferica: verso l'orizzonte tutto vira alla luce verde-chiara dell'aria
      const haze = Math.pow(1 - nz, 3.4) * (0.3 + 0.7 * sun);
      r += (196 - r) * haze; g += (244 - g) * haze; b += (176 - b) * haze;
      // bordo morbido
      const edge = Math.min(1, (1 - Math.sqrt(d2)) * R * 0.9);

      const i = (py * w + px) * 4;
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255 * edge;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function paintStars(canvas: HTMLCanvasElement, W: number, H: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  let s = 77;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const phone = W < 600;
  const count = Math.round((W * H) / (phone ? 2400 : 5200)); // su telefono il cielo è piccolo: più stelle, più vive
  for (let i = 0; i < count; i++) {
    const x = rnd() * W, y = rnd() * H * 0.86, m = rnd();
    const size = (m > 0.96 ? 1.5 : m > 0.8 ? 1 : 0.6) * (phone ? 1.25 : 1);
    ctx.fillStyle = `rgba(${225 + rnd() * 30}, 255, ${215 + rnd() * 40}, ${(phone ? 0.52 : 0.25) + m * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, 6.3);
    ctx.fill();
  }
}

/**
 * Le due tele. La geometria (centro e raggio del pianeta) si legge da un elemento sonda posizionato dal CSS
 * (.th-planet-probe), così resta sempre allineata a tutto il resto della scena.
 */
export function useCosmos() {
  const stars = useRef<HTMLCanvasElement>(null);
  const planet = useRef<HTMLCanvasElement>(null);
  const probe = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    let last = '';
    const draw = () => {
      const p = probe.current?.getBoundingClientRect();
      if (!p || !planet.current || !stars.current) return;
      const W = window.innerWidth, H = window.innerHeight, R = p.width / 2;
      // la tela del pianeta è agganciata all'orizzonte (vedi .th-planet): se l'orizzonte si sposta, si sposta
      // con lui senza essere ridisegnata. Si ridisegna solo se cambiano larghezza, raggio o ascissa.
      const key = [W, H, Math.round(p.left), Math.round(R)].join();
      if (key === last) return;
      last = key;
      paintStars(stars.current, W, H);
      paintPlanet(planet.current, W, H, p.left + R, R, R);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return { stars: <canvas ref={stars} className="th-stars" aria-hidden />, planet: <canvas ref={planet} className="th-planet" aria-hidden />, probe: <div ref={probe} className="th-planet-probe" aria-hidden /> };
}
