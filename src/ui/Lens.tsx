interface Props {
  /** 0 when the shapes only touch, 1 when they nearly cover each other. */
  overlap: number;
  /** Cuts the empty space at the sides, for a large lens with words in it. */
  tight?: boolean;
  className?: string;
}

/** Two shapes that move together. The more they overlap, the further the thinking has come. */
export function Lens({ overlap, tight = false, className = '' }: Props) {
  const apart = 29 - 21 * overlap;
  const half = tight ? 30 + apart : 66;
  return (
    <svg className={`lens ${className}`} aria-hidden="true" viewBox={`${66 - half} 4 ${half * 2} 68`}>
      <circle className="ink-b" cx={66 + apart} cy="38" r="30" />
      <circle className="ink-a" cx={66 - apart} cy="38" r="30" />
    </svg>
  );
}

export function WeekMarks({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div className="week-marks" role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) =>
        i < done ? <Lens key={i} overlap={0.8} /> : <span key={i} className="mark-open" />,
      )}
    </div>
  );
}
