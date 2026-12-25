import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/kit/tokens.css';
import '../../src/kit/scenes.css';
import '../../src/ui/fonts.css';
import '../../src/ui/themes.css';
import './review.css';
import { Demo } from './Demo';
import { Site } from './Site';

/** `npm run review:site` builds the real site. Everything else is the click-through version. */
createRoot(document.getElementById('root')!).render(
  <StrictMode>{import.meta.env.MODE === 'site' ? <Site /> : <Demo />}</StrictMode>,
);
