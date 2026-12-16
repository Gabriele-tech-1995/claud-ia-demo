/**
 * Voce dimostrativa: sintesi vocale GENERICA del browser (Web Speech API), dichiarata come tale nell'interfaccia.
 * Non è e non imita la voce di Claudia Pesle. Gli specialisti usano un timbro leggermente diverso.
 */
let voice: SpeechSynthesisVoice | null = null;
const hasTTS = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function pickVoice() {
  if (!hasTTS()) return;
  const all = speechSynthesis.getVoices();
  voice = all.find((v) => v.lang?.toLowerCase().startsWith('it')) ?? null;
}
if (hasTTS()) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

export const voiceAvailable = () => hasTTS();

/** pronuncia il testo; si risolve a fine lettura (o subito se la voce non c'è) */
export function speak(text: string, pitch = 1): Promise<void> {
  if (!hasTTS()) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text.replace(/CLAUD-IA/g, 'Claudia'));
    u.lang = 'it-IT';
    if (voice) u.voice = voice;
    u.pitch = pitch;
    u.rate = 1.02;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
    setTimeout(resolve, 20_000);
  });
}

export function hush() {
  if (hasTTS()) speechSynthesis.cancel();
}
