'use client';
/**
 * La grafica «Roots» di CLAUD-IA dentro Next.js. Solo lato browser (legge window, orologio e fuso al caricamento):
 * si carica con next/dynamic e ssr: false, vedi RootsPagina.tsx.
 * L'ORDINE degli stili conta: a pari peso vince l'ultimo.
 */
import './caratteri.css';
import './scena/chat/chat.css';
import './scena/entrance/entrance.css';
import './scena/skin.css';
import './scena/atmosphere/atmosphere.css';
import './scena/grande-schermo.css';
import './roots-pagina.css';
import { App } from './scena/App';

export default function RootsApp() {
  return (
    <div id="root">
      <App />
    </div>
  );
}
