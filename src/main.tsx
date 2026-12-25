import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { indexedDbStore } from './storage/indexedDbStore';
import { App } from './ui/App';
import './ui/fonts.css';
import './kit/tokens.css';
import './kit/scenes.css';
import './ui/themes.css';
import './ui/app.css';

const store = indexedDbStore();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
