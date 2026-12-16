import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/exo-2';
import '@fontsource-variable/unbounded';
import { App } from './App';
import '../shared-ui/blocks.css';
import './styles.css';
import './entrance/entrance.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
