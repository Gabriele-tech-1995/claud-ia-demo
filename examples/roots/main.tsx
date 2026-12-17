import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/hanken-grotesk';
import { App } from './App';
// stessa struttura e stessi stili della proposta approvata…
import '../shared-ui/blocks.css';
import '../command-center/orbit.css';
import '../command-center/entrance/entrance.css';
// …e sopra, la pelle di Roots
import './skin.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
