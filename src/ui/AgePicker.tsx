import { useState } from 'react';
import { AGE_SETS, type AgeSet } from '../content/problems';
import { byAge, strings } from '../content/strings';
import { storiesOf } from '../content/subjects';
import { needsParent } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { GrownUp } from './GrownUp';
import { Footer } from './Nav';
import { Picture } from './Picture';

interface Props {
  /** The age that was played just before, if any. */
  lastAge: AgeSet | null;
  onPick: (age: AgeSet) => void;
}

export function AgePicker({ lastAge, onPick }: Props) {
  const [asking, setAsking] = useState<AgeSet | null>(null);
  if (asking) return <GrownUp onPass={() => onPick(asking)} onBack={() => setAsking(null)} />;
  const pick = (age: AgeSet) => (lastAge && needsParent(lastAge) && !needsParent(age) ? setAsking(age) : onPick(age));
  return (
    <div className="page ages">
      <FocusedHeading>{strings.ageTitle}</FocusedHeading>
      <p>{strings.ageSubtitle}</p>
      {AGE_SETS.map((age) => {
        const story = storiesOf(age, 'relations')[0];
        return (
          // Each button carries its own age, so it shows the colours and letters the player will get.
          <button key={age} className="age" data-age={age} data-in onClick={() => pick(age)}>
            <Picture age={age} storyId={story.id} subject="relations" at="cover" />
            <span className="age-text">
              <strong>{byAge[age].label}</strong>
              <span>{byAge[age].tone}</span>
            </span>
          </button>
        );
      })}
      <p className="small">{strings.ageBack}</p>
      <Footer />
    </div>
  );
}
