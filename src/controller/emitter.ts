/** Emettitore di eventi tipizzato, minimale e senza dipendenze. */
export class Emitter<M extends object> {
  private map = new Map<keyof M, Set<(p: never) => void>>();

  on<K extends keyof M>(type: K, fn: (payload: M[K]) => void): () => void {
    let s = this.map.get(type);
    if (!s) this.map.set(type, (s = new Set()));
    s.add(fn as (p: never) => void);
    return () => this.off(type, fn);
  }

  once<K extends keyof M>(type: K, fn: (payload: M[K]) => void): () => void {
    const off = this.on(type, (p) => {
      off();
      fn(p);
    });
    return off;
  }

  off<K extends keyof M>(type: K, fn: (payload: M[K]) => void) {
    this.map.get(type)?.delete(fn as (p: never) => void);
  }

  emit<K extends keyof M>(type: K, payload: M[K]) {
    const s = this.map.get(type);
    if (!s) return;
    for (const fn of [...s]) {
      try {
        (fn as (p: M[K]) => void)(payload);
      } catch (e) {
        // un ascoltatore difettoso non deve fermare il personaggio
        console.error('[ClaudiaAvatar] errore in un gestore di eventi', e);
      }
    }
  }

  clear() {
    this.map.clear();
  }
}
