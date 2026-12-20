import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/hanken-grotesk';
import { App } from './App';
import { registraOffline } from './offline/offline';
// stessa struttura e stessi stili della proposta approvata…
import './chat/chat.css';
import './entrance/entrance.css';
// …e sopra, la pelle di Roots
import './skin.css';
// …e la luce dell'ora: atmosfere, colori adattivi, Claudia nella scena
import './atmosphere/atmosphere.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Roots offline: salva sul dispositivo ciò che si usa (solo i file della demo), per riaprirla anche senza rete
registraOffline();
