import { chooseMode, MODES, useModeChoice } from '../mode';
import { useText } from './text';

/** Kept on the device for every age, like the language. */
export function ModePicker() {
  const { strings } = useText();
  const choice = useModeChoice();
  return (
    <div className="setting language">
      <strong>{strings.modeTitle}</strong>
      <div className="stack-small">
        <div className="languages" role="group" aria-label={strings.modeTitle}>
          {MODES.map((mode) => (
            <button key={mode} className="outline" aria-pressed={mode === choice} onClick={() => chooseMode(mode)}>
              {strings.modes[mode]}
            </button>
          ))}
        </div>
        <p className="small">{strings.modeNote}</p>
      </div>
    </div>
  );
}
