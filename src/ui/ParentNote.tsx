import { useEffect } from 'react';
import type { AgeSet } from '../content/problems';
import type { Action, Player } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { canSpeak, hush, say, useSpeaking, useVoices } from './speech';
import { useText } from './text';

export function ParentNote({ age, player, dispatch }: { age: AgeSet; player: Player; dispatch: (action: Action) => void }) {
  const { strings } = useText();
  return (
    <div className="page start">
      <div className="middle">
        <FocusedHeading>{strings.parentTitle}</FocusedHeading>
        <ul className="panel points">
          {strings.parentPoints.map((point) => (
            <li key={point}>
              <Icon name="tick" />
              {point}
            </li>
          ))}
        </ul>
        {player.readAloud && (canSpeak ? <VoiceCheck age={age} /> : <p className="panel small">{strings.voiceNoBrowser}</p>)}
        <p className="small">
          <a href={strings.privacyPage}>{strings.privacy}</a>
        </p>
      </div>
      <div className="bottom">
        <button className="main" onClick={() => dispatch({ type: 'agree' })}>
          {strings.parentAgree}
        </button>
        <button className="quiet" onClick={() => dispatch({ type: 'changeAge' })}>
          {strings.back}
        </button>
      </div>
    </div>
  );
}

/** A child who can't hear the voice may not know that there should be one, so a parent tries it here. */
function VoiceCheck({ age }: { age: AgeSet }) {
  const { language, strings } = useText();
  const { noneOnDevice } = useVoices(age, language);
  const speaking = useSpeaking();
  useEffect(() => hush, []);
  if (noneOnDevice) return <p className="panel small">{strings.voiceNone}</p>;
  return (
    <button className="outline with-icon" onClick={() => (speaking ? hush() : say(strings.voiceSample, { age, voice: '', language }))}>
      <Icon name="speak" />
      {strings.voiceTry}
    </button>
  );
}
