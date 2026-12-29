/**
 * «Il ramo vivente»: il selettore delle dieci lingue di Roots.
 *
 * Schermi larghi — è il ramo d'olivo in alto, lo stesso della fotografia: dieci delle sue foglie sono state
 * ritagliate dalla foto (assets/ramo/foglia-N.webp) e sono pulsanti veri. Passandoci sopra la foglia si muove e
 * compare il nome della lingua; con un clic la lingua cambia subito, la foglia si stacca e cade portata dal vento
 * (dietro Claudia e dietro il banco, mai sopra testi, campi o marchi), poi una foglia nuova ricresce al suo posto.
 *
 * Telefono — il ramo in alto a destra è il punto d'accesso: un'etichetta discreta con la lingua attuale. Toccandola
 * le dieci lingue si aprono come un rametto, cinque foglie per parte; scelta una lingua il rametto si chiude e una
 * foglia cade lungo il bordo, dietro Claudia. Si chiude anche senza scegliere (×, Esc, tocco fuori).
 *
 * In entrambi i casi una breve conferma nella nuova lingua («Lingua impostata: Italiano») viene annunciata anche
 * ai lettori di schermo; con «riduci movimento» la lingua cambia senza cadute né oscillazioni.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { LANGS, type Lang, type Strings } from './entrance/locales';
import type { Regia } from './direction/Regia';
import ramoBase from './assets/ramo/ramo-base.webp';
import f0 from './assets/ramo/foglia-0.webp';
import f1 from './assets/ramo/foglia-1.webp';
import f2 from './assets/ramo/foglia-2.webp';
import f3 from './assets/ramo/foglia-3.webp';
import f4 from './assets/ramo/foglia-4.webp';
import f5 from './assets/ramo/foglia-5.webp';
import f6 from './assets/ramo/foglia-6.webp';
import f7 from './assets/ramo/foglia-7.webp';
import f8 from './assets/ramo/foglia-8.webp';
import f9 from './assets/ramo/foglia-9.webp';

const SRC = [f0, f1, f2, f3, f4, f5, f6, f7, f8, f9];
/**
 * Dove sta ogni foglia nella fotografia del ramo (in % di 1127×579): riquadro x, y, larghezza, altezza; punto
 * d'attacco al rametto (ox, oy) e punta (tx, ty), in % del riquadro. Ricavati dal ritaglio, da sinistra a destra.
 */
const LEAVES: [number, number, number, number, number, number, number, number][] = [
  [2.218, 15.544, 7.631, 28.152, 96.5, 1.2, 2.3, 98.2],
  [10.47, 18.998, 5.59, 36.442, 9.5, 0.9, 95.2, 98.6],
  [21.562, 35.06, 5.59, 31.434, 93.7, 1.1, 4.8, 98.4],
  [25.732, 39.724, 3.549, 36.788, 57.5, 0.9, 42.5, 98.6],
  [29.281, 44.214, 8.163, 29.534, 3.3, 1.2, 96.7, 98.2],
  [46.406, 42.832, 3.461, 32.988, 59.0, 1.0, 43.6, 98.4],
  [54.037, 48.705, 4.969, 32.124, 10.7, 1.1, 94.6, 98.4],
  [75.776, 68.394, 2.573, 30.57, 58.6, 1.1, 65.5, 98.9],
  [78.616, 68.739, 6.211, 24.698, 4.3, 1.4, 98.6, 97.9],
  [85.626, 69.948, 6.655, 29.879, 4.0, 1.2, 96.0, 98.3],
];

/** inclinazione naturale della foglia nel ritaglio (gradi; positiva se la punta va a destra), per raddrizzarla */
const axis = (k: number) => {
  const [, , w, h, ox, oy, tx, ty] = LEAVES[k];
  return (Math.atan2(((tx - ox) * w * 1127) / 100, ((ty - oy) * h * 579) / 100) * 180) / Math.PI;
};

/** la conferma, nella lingua appena scelta */
const SET: Record<Lang, string> = {
  it: 'Lingua impostata: Italiano',
  en: 'Language set: English',
  fr: 'Langue sélectionnée\u00a0: Français',
  de: 'Sprache eingestellt: Deutsch',
  es: 'Idioma configurado: Español',
  pt: 'Idioma definido: Português',
  ro: 'Limba setată: Română',
  ru: 'Выбран язык: Русский',
  lv: 'Valoda iestatīta: Latviešu',
  bg: 'Избран език: Български',
};
const CLOSE: Record<Lang, string> = { it: 'Chiudi', en: 'Close', fr: 'Fermer', de: 'Schließen', es: 'Cerrar', pt: 'Fechar', ro: 'Închide', ru: 'Закрыть', lv: 'Aizvērt', bg: 'Затвори' };
const CHANGE: Record<Lang, string> = { it: 'Cambia lingua', en: 'Change language', fr: 'Changer de langue', de: 'Sprache ändern', es: 'Cambiar idioma', pt: 'Mudar idioma', ro: 'Schimbă limba', ru: 'Сменить язык', lv: 'Mainīt valodu', bg: 'Смяна на езика' };

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const REGROW_MS = 1700;

/**
 * La caduta: un ritratto della foglia (stessa immagine, stessa misura) parte dal punto in cui era e scende
 * oscillando, spinta dal vento verso Claudia. Il percorso evita i riquadri indicati (titolo, testi, campi, marchi):
 * se li incontrerebbe, il vento la porta di lato prima di arrivarci. Finisce dietro il bordo del banco.
 */
function fall(from: HTMLElement, src: string, dir: 1 | -1, avoid: DOMRect[], verso?: number) {
  const layer = document.querySelector<HTMLElement>('.rs-fall');
  if (!layer || layer.childElementCount > 8) return;
  const box = from.getBoundingClientRect();
  const home = layer.getBoundingClientRect();
  const root = layer.closest<HTMLElement>('.th');
  const floor = root ? parseFloat(getComputedStyle(root).getPropertyValue('--hy')) || box.bottom + 300 : box.bottom + 300;
  const leaf = document.createElement('img');
  leaf.src = src;
  leaf.alt = '';
  leaf.className = 'rs-falling';
  Object.assign(leaf.style, { left: `${box.left - home.left}px`, top: `${box.top - home.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  layer.appendChild(leaf);

  const N = 30;
  const drop = Math.max(120, floor - box.top + box.height * 0.2);
  const box0 = from.getBoundingClientRect();
  // `verso` (frazione della larghezza dello schermo): il vento porta la foglia fin lì, dalla parte in cui Claudia guarda
  const wind = verso === undefined ? dir * (36 + Math.random() * 44) : window.innerWidth * verso - (box0.left + box0.width / 2) + (Math.random() - 0.5) * 24;
  const spin = dir * (150 + Math.random() * 150);
  const phase = Math.random() * Math.PI * 2;
  const r = Math.max(box.width, box.height) / 2 + 8;
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const ys = Array.from({ length: N + 1 }, (_, i) => drop * Math.pow(i / N, 1.6));
  const base = ys.map((_, i) => {
    const p = i / N;
    return wind * p + 20 * Math.sin(p * Math.PI * 3.1 + phase) * (0.25 + 0.75 * p);
  });
  // spostamento laterale necessario per non passare sopra ai riquadri da evitare (solo verso Claudia)
  let need = 0;
  let hit = N;
  ys.forEach((y, i) => {
    for (const a of avoid) {
      const top = a.top - r, bottom = a.bottom + r;
      if (cy + y < top || cy + y > bottom) continue;
      const x = cx + base[i];
      const push = dir > 0 ? a.right + r - x : x - (a.left - r);
      if (push > need) need = push;
      if (push > 0 && i < hit) hit = i;
    }
  });
  const ramp = Math.max(3, hit);
  const ease = (q: number) => (q >= 1 ? 1 : q * q * (3 - 2 * q));
  const xs = base.map((x, i) => x + dir * need * ease(i / ramp));
  const maxX = window.innerWidth - box.right - 6;
  const frames = ys.map((y, i) => {
    const p = i / N;
    const x = Math.max(-box.left + 6, Math.min(maxX, xs[i]));
    const rot = spin * p + 26 * Math.sin(p * Math.PI * 3.1 + phase + 0.6);
    return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`, opacity: p > 0.86 ? (1 - p) / 0.14 : 1, offset: p };
  });
  const anim = leaf.animate(frames, { duration: 1900 + Math.random() * 400, easing: 'linear', fill: 'forwards' });
  const done = () => leaf.remove();
  anim.onfinish = done;
  anim.oncancel = done;
}

/** i riquadri da non attraversare: parole (riga per riga, quanto sono lunghe davvero), accesso, marchi, dichiarazioni */
const obstacles = () => {
  const rects: DOMRect[] = [];
  document.querySelectorAll<HTMLElement>('.th-say h1, .th-sub, .th-ai').forEach((el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.parentElement?.closest('.rs-sr')) continue; // il nome per i lettori di schermo non occupa spazio
      const range = document.createRange();
      range.selectNodeContents(n);
      rects.push(...Array.from(range.getClientRects()));
    }
  });
  document.querySelectorAll<HTMLElement>('.th-act .th-field, .th-act .th-ctx, .th-act .th-go, .th-act .th-switch, .th-demo, .th-start, .rs-lockup, .rs-name-svg').forEach((el) => rects.push(el.getBoundingClientRect()));
  return rects.filter((r) => r.width > 0 && r.height > 0);
};

export function LivingBranch({ lang, setLang, t, regia, chipLabel }: { lang: Lang; setLang: (l: Lang) => void; t: Strings; regia?: Regia | null; /** nome scritto sotto la sigla (barra della chat su telefono) */ chipLabel?: string }) {
  const [gone, setGone] = useState<Record<number, boolean>>({});
  const [note, setNote] = useState<{ text: string; lang: Lang; n: number } | null>(null);
  const [open, setOpen] = useState(false);
  // la lingua appena scelta: si vede subito (foglia, sigla, conferma) anche se il cambio vero arriva al culmine dello sguardo
  const [chosen, setChosen] = useState<Lang | null>(null);
  const timers = useRef<number[]>([]);
  const chip = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const leafRefs = useRef<(HTMLImageElement | null)[]>([]);
  const branchImg = useRef<HTMLDivElement>(null);

  useEffect(() => () => timers.current.forEach((id) => clearTimeout(id)), []);
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  };

  const confirm = useCallback((l: Lang) => {
    setNote((now) => ({ text: SET[l], lang: l, n: (now?.n ?? 0) + 1 }));
  }, []);
  // la conferma resta qualche istante, poi si dissolve
  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(null), 3600);
    return () => clearTimeout(id);
  }, [note]);

  /**
   * Il cambio lingua è una piccola scena (direction/Regia.ts, `lingua`): la foglia si stacca, Claudia la guarda
   * (riposo 2), la lingua cambia quando lo sguardo è al culmine, poi lei torna frontale e accoglie.
   * Senza regia, con meno movimento o se Claudia è occupata: tutto subito.
   * Il riscontro invece è immediato: la scelta si vede e la conferma compare nel momento del clic,
   * così l'attesa si legge come parte della scena e non come lentezza dell'interfaccia.
   */
  const scene = (l: Lang, drop: () => void) => {
    setChosen(l);
    confirm(l);
    const commit = () => {
      setLang(l);
      setChosen((c) => (c === l ? null : c));
    };
    if (regia) regia.lingua(commit, drop);
    else commit(), drop();
  };

  /** computer: clic su una foglia del ramo */
  const pickLeaf = (k: number) => {
    const l = LANGS[k].code;
    const img = leafRefs.current[k];
    const busy = gone[k];
    scene(
      l,
      () => {
        if (reduced() || busy || !img) return;
        // portata dal vento verso destra, oltre Claudia, che la segue con lo sguardo
        fall(img, SRC[k], 1, obstacles());
        setGone((g) => ({ ...g, [k]: true }));
        later(() => setGone((g) => ({ ...g, [k]: false })), REGROW_MS);
      },
    );
  };

  /** telefono: scelta dal rametto aperto */
  const pickSprig = (k: number) => {
    const l = LANGS[k].code;
    setOpen(false);
    chip.current?.focus({ preventScroll: true });
    scene(
      l,
      // la foglia si stacca dal ramo in alto a destra e il vento la porta a sinistra, passando dietro Claudia: lei si
      // volta da quella parte e la segue con lo sguardo (prima scendeva a destra mentre lei guardava a sinistra)
      () => !reduced() && branchImg.current && fall(branchImg.current, SRC[k], -1, [], 0.16),
    );
  };

  // rametto aperto: Esc chiude, il fuoco va sulla lingua attuale
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        chip.current?.focus({ preventScroll: true });
      }
      // finestra modale: il Tab gira tra i suoi comandi e non esce sulla pagina dietro
      if (e.key === 'Tab' && panel.current) {
        const all = Array.from(panel.current.querySelectorAll<HTMLElement>('button:not([disabled])'));
        if (!all.length) return;
        const at = all.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        const next = at < 0 ? (e.shiftKey ? all.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + all.length) % all.length;
        all[next].focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // frecce: da una foglia alla successiva
  const arrows = (e: KeyboardEvent<HTMLElement>) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(e.key in keys)) return;
    const all = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button[lang]'));
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    all[(at + keys[e.key] + all.length) % all.length].focus();
  };

  const shown = chosen ?? lang;
  const current = LANGS.find((l) => l.code === shown)!;
  return (
    <>
      {/* computer: il ramo con le dieci foglie */}
      <div className="rs-tree" role="group" aria-label={t.language} onKeyDown={arrows}>
        <div className="rs-tree-sway">
          {LEAVES.map(([x, y, w, h, ox, oy, tx, ty], k) => {
            const l = LANGS[k];
            return (
              <button
                key={l.code}
                type="button"
                lang={l.code}
                className="rs-leaf"
                aria-pressed={l.code === shown}
                aria-label={l.name}
                tabIndex={l.code === shown ? 0 : -1}
                data-chosen={l.code === chosen ? '1' : undefined}
                data-gone={gone[k] ? '1' : '0'}
                data-side={tx < ox ? 'l' : 'r'}
                onClick={() => pickLeaf(k)}
                style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, ['--ox' as string]: `${ox}%`, ['--oy' as string]: `${oy}%`, ['--tx' as string]: `${tx}%`, ['--ty' as string]: `${ty}%`, ['--n' as string]: k } as CSSProperties}
              >
                <img ref={(el) => { leafRefs.current[k] = el; }} src={SRC[k]} alt="" draggable={false} />
                <span className="rs-leaf-tag" aria-hidden>
                  <span className="rs-leaf-code">{l.code}</span>
                  <span className="rs-leaf-name">{l.name}</span>
                </span>
              </button>
            );
          })}
          <img className="rs-tree-base" src={ramoBase} alt="" draggable={false} aria-hidden />
        </div>
      </div>

      {/* telefono: il punto d'accesso sul ramo in alto a destra */}
      <div className="rs-sprig-anchor" ref={branchImg} aria-hidden />
      <button
        ref={chip}
        type="button"
        className="rs-chip"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${t.language}: ${current.name}. ${CHANGE[lang]}`}
        data-chosen={chosen ? '1' : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <svg className="rs-chip-leaf" viewBox="0 0 12 24" aria-hidden>
          <path d="M6 0C11.4 6.6 11.4 16.4 6 24C.6 16.4.6 6.6 6 0Z" />
          <path d="M6 2.5V22" />
        </svg>
        <span className="rs-chip-code">{shown}</span>
        {chipLabel && <span className="rs-chip-label">{chipLabel}</span>}
      </button>
      {open && (
        <div className="rs-sprig" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="rs-sprig-box" role="dialog" aria-modal="true" aria-label={t.language} ref={panel} onKeyDown={arrows}>
            <p className="rs-sprig-title">{t.language}</p>
            <button type="button" className="rs-sprig-close" aria-label={CLOSE[lang]} onClick={() => (setOpen(false), chip.current?.focus({ preventScroll: true }))}>
              <svg viewBox="0 0 14 14" aria-hidden>
                <path d="M2 2l10 10M12 2 2 12" />
              </svg>
            </button>
            <svg className="rs-sprig-stem" viewBox="0 0 20 300" preserveAspectRatio="none" aria-hidden>
              <path d="M10 0C13 60 7 120 10 180S12 260 9 300" />
            </svg>
            <ul>
              {LANGS.map((l, k) => (
                <li key={l.code} className={k % 2 ? 'r' : 'l'} style={{ ['--n' as string]: k } as CSSProperties}>
                  <button type="button" lang={l.code} aria-pressed={l.code === shown} onClick={() => pickSprig(k)}>
                    <span className="rs-sprig-leaf" style={{ ['--a' as string]: `${axis(k)}deg` } as CSSProperties}>
                      <img src={SRC[k]} alt="" draggable={false} />
                    </span>
                    <span className="rs-sprig-text">
                      <span className="rs-sprig-code" aria-hidden>
                        {l.code}
                      </span>
                      <span className="rs-sprig-name">{l.name}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* la conferma: discreta, nella nuova lingua, annunciata ai lettori di schermo */}
      <p className="rs-lang-note" role="status" aria-live="polite">
        {note && (
          <span key={note.n} lang={note.lang}>
            {note.text}
          </span>
        )}
      </p>
    </>
  );
}
