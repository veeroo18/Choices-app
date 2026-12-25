import { AGE_SETS, type AgeSet } from '../content/problems';
import { byAge, strings } from '../content/strings';
import { storiesOf } from '../content/subjects';
import { FocusedHeading } from './FocusedHeading';
import { Footer } from './Nav';
import { Picture } from './Picture';

export function AgePicker({ onPick }: { onPick: (age: AgeSet) => void }) {
  return (
    <div className="page ages">
      <FocusedHeading>{strings.ageTitle}</FocusedHeading>
      <p>{strings.ageSubtitle}</p>
      {AGE_SETS.map((age) => {
        const story = storiesOf(age, 'relations')[0];
        return (
          // Each button carries its own age, so it shows the colours and letters the player will get.
          <button key={age} className="age" data-age={age} data-in onClick={() => onPick(age)}>
            <Picture age={age} storyId={story.id} subject="relations" at="cover" />
            <span className="age-text">
              <strong>{byAge[age].label}</strong>
              <span>{byAge[age].tone}</span>
            </span>
          </button>
        );
      })}
      <p className="small">
        <strong>{strings.ageUnder18}</strong> {strings.ageBack}
      </p>
      <Footer />
    </div>
  );
}
