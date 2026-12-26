import { chooseMode, MODES, useModeChoice, type Mode } from '../../src/mode';

const LABELS: Record<Mode, string> = { system: 'System', light: 'Light', dark: 'Dark' };

/** At the end of every page. The choice stays in this browser. */
export function ModeSetting() {
  const choice = useModeChoice();
  return (
    <footer className="page mode no-print">
      <label htmlFor="mode">Light or dark</label>
      <select id="mode" value={choice} onChange={(e) => chooseMode(e.target.value as Mode)}>
        {MODES.map((mode) => (
          <option key={mode} value={mode}>
            {LABELS[mode]}
          </option>
        ))}
      </select>
      <p className="note">System follows your phone or computer.</p>
    </footer>
  );
}
