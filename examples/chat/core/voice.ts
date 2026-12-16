import { buildTimeline, FrameSmoother, visemeAt } from './lipsync';
import type { SpeechFrame } from './types';

export interface SpeakOptions {
  /** true = voce sintetica del browser (Fase 2 dimostrativa); false = solo testo (Fase 1) */
  voice: boolean;
  /** caratteri/secondo quando la voce è spenta */
  cps: number;
  onChars(visible: number): void;
  onFrame(f: SpeechFrame): void;
  onLog(level: 'info' | 'warn' | 'error', msg: string): void;
}

export interface SpeakHandle {
  done: Promise<'voice' | 'simulated' | 'cancelled'>;
  cancel(): void;
}

/**
 * Voce dimostrativa: Web Speech API (speechSynthesis) con una voce sintetica GENERICA del sistema,
 * dichiarata come tale nell'interfaccia. Non è e non imita la voce di Claudia.
 *
 * Lip-sync: timeline di viseme ricavata dal testo, ri-sincronizzata sugli eventi `boundary`
 * (inizio di ogni parola) quando il browser li fornisce. Se la voce non è disponibile
 * (es. browser senza voci italiane o headless), si ricade su una temporizzazione simulata.
 *
 * In Fase 2 questa classe va sostituita da uno stream TTS (es. ElevenLabs WebSocket con
 * allineamento per carattere, o Azure con eventi viseme): l'interfaccia verso il renderer non cambia.
 */
export class VoiceEngine {
  private smoother = new FrameSmoother();
  private italianVoice: SpeechSynthesisVoice | null = null;
  private voicesReady: Promise<void>;

  constructor() {
    this.voicesReady = new Promise((resolve) => {
      if (typeof speechSynthesis === 'undefined') return resolve();
      const pick = () => {
        const voices = speechSynthesis.getVoices();
        this.italianVoice =
          voices.find((v) => v.lang?.toLowerCase().startsWith('it') && /female|donna|alice|elsa|federica|isabella|google/i.test(v.name)) ??
          voices.find((v) => v.lang?.toLowerCase().startsWith('it')) ??
          null;
        if (voices.length) resolve();
      };
      pick();
      speechSynthesis.addEventListener?.('voiceschanged', pick);
      setTimeout(resolve, 800);
    });
  }

  get available(): boolean {
    return typeof speechSynthesis !== 'undefined';
  }

  get voiceName(): string {
    return this.italianVoice ? `${this.italianVoice.name} (${this.italianVoice.lang})` : 'nessuna voce italiana disponibile';
  }

  speak(text: string, opts: SpeakOptions): SpeakHandle {
    let cancelled = false;
    let raf = 0;
    let utter: SpeechSynthesisUtterance | null = null;
    this.smoother.reset();

    const cancel = () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      if (utter && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
      opts.onFrame({ viseme: 'sil', jaw: 0, wide: 0, round: 0, voiced: false });
    };

    const done = (async (): Promise<'voice' | 'simulated' | 'cancelled'> => {
      let useVoice = opts.voice && this.available;
      if (useVoice) {
        await this.voicesReady;
        if (!this.italianVoice) {
          opts.onLog('warn', 'Voce: nessuna voce italiana nel browser, uso la temporizzazione simulata (labiale senza audio).');
          useVoice = false;
        }
      }
      if (cancelled) return 'cancelled';

      // velocità: voce TTS italiana ~14 car/s a rate 1.0; senza voce usiamo cps di lettura
      const cps = useVoice ? 14 : opts.cps;
      const tl = buildTimeline(text, cps);
      let offset = 0; // correzione dagli eventi boundary
      let started = performance.now();
      let audioEnded = !useVoice;
      let audioStarted = !useVoice;

      if (useVoice) {
        utter = new SpeechSynthesisUtterance(text);
        utter.voice = this.italianVoice;
        utter.lang = this.italianVoice!.lang;
        utter.rate = 1.0;
        utter.pitch = 1.05;
        utter.onstart = () => {
          started = performance.now();
          audioStarted = true;
          opts.onLog('info', `Voce sintetica avviata: ${this.voiceName}`);
        };
        utter.onboundary = (e) => {
          const item = tl.items[Math.min(e.charIndex, tl.items.length - 1)];
          if (item) offset = item.start - (performance.now() - started);
        };
        utter.onend = () => (audioEnded = true);
        utter.onerror = (e) => {
          const code = (e as SpeechSynthesisErrorEvent).error;
          // 'interrupted'/'canceled' sono l'effetto normale di cancel(): non è un errore
          if (code === 'interrupted' || code === 'canceled') {
            audioEnded = true;
            return;
          }
          opts.onLog('error', `Voce: errore speechSynthesis (${(e as SpeechSynthesisErrorEvent).error}) — prosegue in simulazione.`);
          audioEnded = true;
        };
        speechSynthesis.cancel();
        speechSynthesis.speak(utter);
        // se l'audio non parte entro 1.5s (autoplay bloccato, nessun motore TTS) si procede simulati
        setTimeout(() => {
          if (!audioStarted && !cancelled) {
            opts.onLog('warn', 'Voce: l\'audio non è partito entro 1,5 s, uso la temporizzazione simulata.');
            audioStarted = true;
            audioEnded = true;
            useVoice = false;
            started = performance.now();
            speechSynthesis.cancel();
          }
        }, 1500);
      }

      return new Promise((resolve) => {
        let last = performance.now();
        const tick = () => {
          if (cancelled) return resolve('cancelled');
          const now = performance.now();
          const dt = now - last;
          last = now;
          if (!audioStarted) {
            raf = requestAnimationFrame(tick);
            return;
          }
          const t = now - started + offset;
          const item = visemeAt(tl.items, t);
          const visible = item ? item.char : text.length;
          opts.onChars(Math.min(text.length, visible + 1));
          opts.onFrame(this.smoother.next(item?.viseme ?? 'sil', useVoice, dt));
          const timelineOver = t >= tl.duration;
          // con voce reale si termina quando finisce l'audio (con margine di sicurezza)
          if ((timelineOver && audioEnded) || t > tl.duration + 4000) {
            opts.onChars(text.length);
            opts.onFrame({ viseme: 'sil', jaw: 0, wide: 0, round: 0, voiced: useVoice });
            return resolve(useVoice ? 'voice' : 'simulated');
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      });
    })();

    return { done, cancel };
  }
}
