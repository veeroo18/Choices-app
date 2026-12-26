import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { applyRelease } from './content/subjects';
import { savedReleases } from './storage/releases';
import { indexedDbStore } from './storage/indexedDbStore';
import { App } from './ui/App';
import './ui/fonts.css';
import './kit/tokens.css';
import './kit/scenes.css';
import './kit/badges.css';
import './ui/themes.css';
import './ui/app.css';
import './ui/me.css';

const store = indexedDbStore();
for (const release of await savedReleases()) applyRelease(release);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
