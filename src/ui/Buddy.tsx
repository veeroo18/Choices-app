import type { ReactNode } from 'react';
import { useSpeaking } from './speech';

/** The two shapes of the app with a face. It talks the player through the first pages and the stories. */
export function Buddy() {
  const speaking = useSpeaking();
  return (
    <svg className="buddy" data-speaking={speaking} aria-hidden="true" viewBox="0 0 120 80">
      <circle className="ink-b" cx="76" cy="40" r="36" />
      <circle className="ink-a" cx="44" cy="40" r="36" />
      <path className="core" d="M60 7.8A36 36 0 0 1 60 72.2A36 36 0 0 1 60 7.8" />
      <g className="eyes">
        <circle cx="48" cy="34" r="9.5" />
        <circle cx="72" cy="34" r="9.5" />
        <circle className="pupil" cx="50" cy="35" r="4.5" />
        <circle className="pupil" cx="70" cy="35" r="4.5" />
      </g>
      <path className="smile" d="M52 51Q60 60 68 51" />
    </svg>
  );
}

/** Something the buddy says. A new line pops in. */
export function BuddySays({ children, line, large = false }: { children?: ReactNode; line?: string; large?: boolean }) {
  return (
    <div className="buddy-says" data-large={large}>
      <Buddy />
      <div className="bubble" key={line} aria-live="polite">
        {children ?? line}
      </div>
    </div>
  );
}
