import { Icon } from './icons';

/** A tick for each finished story of the week, and an open ring for each one still to play. */
export function WeekMarks({ done, total, label }: { done: number; total: number; label?: string }) {
  if (!total) return null;
  const spoken = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <div className="week-marks" {...spoken}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < done ? 'check' : 'mark-open'}>
          {i < done && <Icon name="tick" />}
        </span>
      ))}
    </div>
  );
}
