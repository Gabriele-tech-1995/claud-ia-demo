import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/hanken-grotesk';
import '../shared-ui/blocks.css';
import '../command-center/orbit.css';
import '../command-center/entrance/entrance.css';
import '../roots/skin.css';
import './ingresso.css';
import { Ingresso } from './Ingresso';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Ingresso />
  </StrictMode>,
);
