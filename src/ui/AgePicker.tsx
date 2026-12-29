import { useState } from 'react';
import { LANGUAGE_NAMES, type Language } from '../content/languages';
import { AGE_SETS, type AgeSet } from '../content/problems';
import { storiesOf } from '../content/subjects';
import { needsParent, type Action } from '../game/progress';
import { BuddySays } from './Buddy';
import { FocusedHeading } from './FocusedHeading';
import { GrownUp } from './GrownUp';
import { Icon } from './icons';
import { Footer } from './Nav';
import { Picture } from './Picture';
import { useText } from './text';
import { useAppear } from './useSounds';

interface Props {
  /** Nobody has played on this device yet. */
  first: boolean;
  /** The age that was played just before, if any. */
  lastAge: AgeSet | null;
  onPick: (age: AgeSet) => void;
  language: Language;
  dispatch: (action: Action) => void;
}

export function AgePicker({ first, lastAge, onPick, language, dispatch }: Props) {
  const { byAge, strings } = useText();
  const [asking, setAsking] = useState<AgeSet | null>(null);
  useAppear('appear', lastAge ?? '18-40');
  if (asking) return <GrownUp onPass={() => onPick(asking)} onBack={() => setAsking(null)} />;
  const pick = (age: AgeSet) => (lastAge && needsParent(lastAge) && !needsParent(age) ? setAsking(age) : onPick(age));
  return (
    <div className="page start ages">
      <button className="quiet to-language" onClick={() => dispatch({ type: 'askLanguage' })}>
        <Icon name="left" />
        {strings.languageTitle}: {LANGUAGE_NAMES[language]}
      </button>
      {first ? (
        <>
          <BuddySays large>
            <FocusedHeading>
              {strings.welcome} <br />
              {strings.ageTitle}
            </FocusedHeading>
          </BuddySays>
        </>
      ) : (
        <>
          <FocusedHeading>{strings.ageTitle}</FocusedHeading>
          <p>{strings.ageSubtitle}</p>
        </>
      )}
      <ul className="age-list">
      {AGE_SETS.map((age) => {
        const story = storiesOf(age, 'relations')[0];
        return (
          // Each button carries its own age, so it shows the colours and letters the player will get.
          <li key={age} data-in>
          <button className="age" data-age={age} onClick={() => pick(age)}>
            <Picture age={age} storyId={story.id} subject="relations" at="cover" />
            <span className="age-text">
              <strong>{byAge[age].label}</strong>
              <span>{byAge[age].tone}</span>
            </span>
          </button>
          </li>
        );
      })}
      </ul>
      {!first && <p className="small">{strings.ageBack}</p>}
      {strings.languageNote && <p className="small">{strings.languageNote}</p>}
      <Footer />
    </div>
  );
}
