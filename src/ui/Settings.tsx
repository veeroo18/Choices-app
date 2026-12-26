import { useState, type ChangeEvent } from 'react';
import type { AgeSet } from '../content/problems';
import { parseBackup, type Action, type Player, type Progress } from '../game/progress';
import type { Shared } from '../sharing/settings';
import { FocusedHeading } from './FocusedHeading';
import { InstallSetting } from './Install';
import { LanguagePicker } from './LanguagePicker';
import { ModePicker } from './ModePicker';
import { Footer } from './Nav';
import { NameSetting } from './PetName';
import { SharePath } from './SharePath';
import { SharingSettings } from './Sharing';
import { canSpeak } from './speech';
import { useText } from './text';
import { Toggle } from './Toggle';
import { go } from './useRoute';
import { VoiceSetting } from './VoiceSetting';

interface Props {
  age: AgeSet;
  player: Player;
  progress: Progress;
  /** Empty for the ages under 18. */
  shared: Shared[];
  dispatch: (action: Action) => void;
}

export function Settings({ age, player, progress, shared, dispatch }: Props) {
  const { byAge, strings } = useText();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');

  const backup = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(progress)], { type: 'application/json' }));
    link.download = 'choices-backup.json';
    link.click();
    // Give the browser time to start the download.
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const saved = parseBackup(await file.text().catch(() => ''));
    input.value = '';
    if (saved) dispatch({ type: 'restore', progress: saved });
    setNote(saved ? strings.restored : strings.restoreFailed);
  };

  return (
    <div className="page">
      <FocusedHeading>{strings.settingsTitle}</FocusedHeading>
      <section className="panel settings">
        <NameSetting age={age} name={player.name} dispatch={dispatch} />
        <div className="setting language">
          <strong>{strings.languageTitle}</strong>
          <LanguagePicker language={progress.language} dispatch={dispatch} />
        </div>
        <ModePicker />
        <div className="setting">
          <span>
            <strong>{strings.ageSetting}</strong>
            <span className="small">{byAge[age].label}</span>
          </span>
          <button className="outline" onClick={() => dispatch({ type: 'changeAge' })}>
            {strings.change}
          </button>
        </div>
        {canSpeak && (
          <Toggle
            title={strings.readTitle}
            note={strings.readNote}
            on={player.readAloud}
            onChange={(on) => dispatch({ type: 'set', setting: 'readAloud', on })}
          />
        )}
        {canSpeak && (
          <VoiceSetting age={age} voice={player.voice} onChange={(voice) => dispatch({ type: 'setVoice', voice })} />
        )}
        <Toggle
          title={strings.soundTitle}
          note={strings.soundNote}
          on={player.sound}
          onChange={(on) => dispatch({ type: 'set', setting: 'sound', on })}
        />
        {'vibrate' in navigator && (
          <Toggle
            title={strings.vibrationTitle}
            note={strings.vibrationNote}
            on={player.vibration}
            onChange={(on) => dispatch({ type: 'set', setting: 'vibration', on })}
          />
        )}
        <Toggle
          title={strings.calmTitle}
          note={strings.calmNote}
          on={player.calm}
          onChange={(on) => dispatch({ type: 'set', setting: 'calm', on })}
        />
        <div className="setting">
          <strong>{strings.guideSetting}</strong>
          <button className="outline" onClick={() => dispatch({ type: 'guide', open: true })}>
            {strings.guideShow}
          </button>
        </div>
      </section>
      <InstallSetting />
      <SharingSettings player={player} shared={shared} dispatch={dispatch} />
      <SharePath age={age} player={player} />
      <section className="stack-small">
        <h2>{strings.progressTitle}</h2>
        <p className="small">{player.agreed.includes('path') ? strings.progressShared : strings.progressNote}</p>
        <div className="pair">
          <button className="outline" onClick={backup}>
            {strings.backup}
          </button>
          <label className="outline">
            {strings.restore}
            <input type="file" accept="application/json,.json" onChange={restore} />
          </label>
        </div>
        {asking ? (
          <div className="panel stack-small" role="group" aria-label={strings.remove}>
            <p>{strings.removeAsk}</p>
            <div className="pair">
              <button className="outline" autoFocus onClick={() => setAsking(false)}>
                {strings.removeNo}
              </button>
              <button
                className="outline"
                onClick={() => {
                  dispatch({ type: 'deleteAll' });
                  go('week');
                }}
              >
                {strings.removeYes}
              </button>
            </div>
          </div>
        ) : (
          <button className="outline" onClick={() => setAsking(true)}>
            {strings.remove}
          </button>
        )}
        <p role="status" className="small">
          {note}
        </p>
      </section>
      <Footer />
    </div>
  );
}
