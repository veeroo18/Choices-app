import { useEffect } from 'react';
import type { AgeSet } from '../content/problems';
import { INCLUDED_SUBJECT, storiesOf, storyIn } from '../content/subjects';
import { hush, say, useSpeaking, useVoices } from './speech';
import { useText } from './text';
import { voiceLabel } from './voices';

interface Props {
  age: AgeSet;
  voice: string;
  onChange: (voice: string) => void;
}

export function VoiceSetting({ age, voice, onChange }: Props) {
  const { language, strings } = useText();
  const { voices, noneOnDevice, borrowed } = useVoices(age, language);
  const speaking = useSpeaking();
  useEffect(() => hush, []);

  const sample = storyIn(storiesOf(age, INCLUDED_SUBJECT)[0], language)?.opening ?? strings.growthNote;
  const listen = (chosen: string) => say(sample, { age, voice: chosen, language });
  // A backup from another phone can name a voice that this one doesn't have.
  const known = voices.some((v) => v.voiceURI === voice) ? voice : '';

  return (
    <div className="setting voice">
      <label>
        <strong>{strings.voiceTitle}</strong>
        <select
          value={known}
          onChange={(event) => {
            onChange(event.target.value);
            listen(event.target.value);
          }}
        >
          <option value="">{strings.voiceBest}</option>
          {voices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {voiceLabel(v, language)}
              {!v.localService && strings.voiceOnline}
            </option>
          ))}
        </select>
      </label>
      <button className="outline" disabled={!known && noneOnDevice} onClick={() => (speaking ? hush() : listen(known))}>
        {speaking ? strings.voiceStop : strings.voiceListen}
      </button>
      {noneOnDevice && <p className="small">{strings.voiceNone}</p>}
      {borrowed && <p className="small">{strings.voiceBorrowed}</p>}
      {voices.some((v) => !v.localService) && <p className="small">{strings.voiceOnlineNote}</p>}
      {/* Android lets a web page choose the accent only. The voice itself is picked in the phone's settings. */}
      {/Android/.test(navigator.userAgent) && (
        <details className="small">
          <summary>{strings.voiceHelpTitle}</summary>
          <ol>
            {strings.voiceHelp.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
