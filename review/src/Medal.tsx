import type { Medal as Kind } from './recognition';

/** The ribbon has the two colours of a choice in the app. A medal that is still to come is only an outline. */
export function Medal({ medal, earned = true }: { medal: Kind; earned?: boolean }) {
  return (
    <svg className="medal" data-medal={medal.id} data-earned={earned} viewBox="0 0 64 84" aria-hidden="true">
      {earned && (
        <>
          <path className="ribbon-b" d="M54 0H37L22 36h17z" />
          <path className="ribbon-a" d="M10 0h17l15 36H25z" />
        </>
      )}
      <circle className="disc" cx="32" cy="55" r="27" />
      {earned && <circle className="ring" cx="32" cy="55" r="22" />}
      <text x="32" y="55" dy="0.36em">
        {medal.at}
      </text>
    </svg>
  );
}
