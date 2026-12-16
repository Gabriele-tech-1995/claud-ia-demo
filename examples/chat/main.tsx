import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ChatExample } from './ChatExample';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ChatExample />
  </StrictMode>,
);
