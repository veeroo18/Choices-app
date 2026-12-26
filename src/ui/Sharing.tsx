import { useState } from 'react';
import type { Player, Action } from '../game/progress';
import type { Agreed, Shared } from '../sharing/settings';
import { FocusedHeading } from './FocusedHeading';
import { useText } from './text';
import { Toggle } from './Toggle';

interface Props {
  player: Player;
  /** What is new to this player. */
  shared: Shared[];
  dispatch: (action: Action) => void;
}

/** Shown to adults once, before anything is shared. No answer is filled in, and both look the same. */
export function Sharing({ player, shared, dispatch }: Props) {
  const { strings } = useText();
  const questions = shared.filter((s): s is Agreed => s !== 'counts');
  const [answers, setAnswers] = useState<Partial<Record<Agreed, boolean>>>({});
  const done = () => dispatch({ type: 'answerSharing', shared, agreed: questions.filter((c) => answers[c]) });
  return (
    <div className="page">
      <FocusedHeading>{strings.sharingTitle}</FocusedHeading>
      <p>{strings.sharingIntro}</p>
      {questions.map((item) => (
        <section key={item} className="panel stack-small" role="group" aria-labelledby={`ask-${item}`}>
          <h2 id={`ask-${item}`}>{strings.sharingAsk[item]}</h2>
          <p className="lines">{strings.sharingNotes[item]}</p>
          <div className="pair">
            {[false, true].map((yes) => (
              <button
                key={String(yes)}
                className="outline answer"
                aria-pressed={answers[item] === yes}
                onClick={() => setAnswers({ ...answers, [item]: yes })}
              >
                {yes ? strings.yes : strings.no}
              </button>
            ))}
          </div>
        </section>
      ))}
      {shared.includes('counts') && (
        <section className="panel settings">
          <Toggle
            title={strings.sharingNames.counts}
            note={strings.sharingNotes.counts}
            on={player.counts}
            onChange={(on) => dispatch({ type: 'set', setting: 'counts', on })}
          />
        </section>
      )}
      <p className="small">
        {strings.sharingLater} <a href={strings.privacyPage}>{strings.privacy}</a>
      </p>
      <div className="bottom">
        <button className="main" disabled={questions.some((c) => answers[c] === undefined)} onClick={done}>
          {strings.next}
        </button>
      </div>
    </div>
  );
}

/** The same choices in the settings. */
export function SharingSettings({ player, shared, dispatch }: Props) {
  const { strings } = useText();
  if (!shared.length) return null;
  return (
    <section className="stack-small">
      <h2>{strings.sharingTitle}</h2>
      <div className="panel settings">
        {shared.map((item) => (
          <Toggle
            key={item}
            title={strings.sharingNames[item]}
            on={item === 'counts' ? player.counts : player.agreed.includes(item)}
            onChange={(on) =>
              dispatch(item === 'counts' ? { type: 'set', setting: 'counts', on } : { type: 'share', item, on })
            }
          />
        ))}
        <details className="setting-details small">
          <summary>{strings.sharingDetails}</summary>
          {shared.map((item) => (
            <p key={item} className="lines">
              <strong>{strings.sharingNames[item]}</strong>
              {`\n${strings.sharingNotes[item]}`}
            </p>
          ))}
        </details>
      </div>
    </section>
  );
}
