import { useId } from 'react';
import { chooseMode, MODES, useModeChoice, type Mode } from '../../src/mode';

const LABELS: Record<Mode, string> = { system: 'System', light: 'Light', dark: 'Dark' };

/** The choice stays in this browser. */
export function ModeSetting() {
  const choice = useModeChoice();
  const id = useId();
  return (
    <div className="mode">
      <label htmlFor={id}>Light or dark</label>
      <select id={id} value={choice} onChange={(e) => chooseMode(e.target.value as Mode)}>
        {MODES.map((mode) => (
          <option key={mode} value={mode}>
            {LABELS[mode]}
          </option>
        ))}
      </select>
      <p className="note">System follows your phone or computer.</p>
    </div>
  );
}
