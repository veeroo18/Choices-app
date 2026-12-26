import { useState } from 'react';
import type { Player, Action } from '../game/progress';
import type { Company, Shared } from '../sharing/settings';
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
  const companies = shared.filter((s): s is Company => s !== 'counts');
  const [answers, setAnswers] = useState<Partial<Record<Company, boolean>>>({});
  const done = () => dispatch({ type: 'answerSharing', shared, agreed: companies.filter((c) => answers[c]) });
  return (
    <div className="page">
      <FocusedHeading>{strings.sharingTitle}</FocusedHeading>
      <p>{strings.sharingIntro}</p>
      {companies.map((company) => (
        <section key={company} className="panel stack-small" role="group" aria-labelledby={`ask-${company}`}>
          <h2 id={`ask-${company}`}>{strings.sharingAsk[company]}</h2>
          <p>{strings.sharingNotes[company]}</p>
          <div className="pair">
            {[false, true].map((yes) => (
              <button
                key={String(yes)}
                className="outline answer"
                aria-pressed={answers[company] === yes}
                onClick={() => setAnswers({ ...answers, [company]: yes })}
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
        <button className="main" disabled={companies.some((c) => answers[c] === undefined)} onClick={done}>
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
            note={strings.sharingNotes[item]}
            on={item === 'counts' ? player.counts : player.agreed.includes(item)}
            onChange={(on) =>
              dispatch(item === 'counts' ? { type: 'set', setting: 'counts', on } : { type: 'share', company: item, on })
            }
          />
        ))}
      </div>
    </section>
  );
}
