import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { applyRelease } from './content/subjects';
import { fetchRelease, savedRelease } from './storage/releases';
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
const release = await savedRelease();
if (release) applyRelease(release);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);

// A new release is only stored now and shown at the next start, so no story changes while it is played.
void fetchRelease(release);
