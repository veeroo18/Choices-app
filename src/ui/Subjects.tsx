import type { AgeSet } from '../content/problems';
import { ALL_SUBJECTS, INCLUDED_SUBJECT, isOpen, type SubjectId } from '../content/subjects';
import type { Action, Player } from '../game/progress';
import { Icon } from './icons';
import { SubjectIcon, SubjectPicture } from './Picture';
import { useText } from './text';

interface Props {
  age: AgeSet;
  player: Player;
  dispatch: (action: Action) => void;
}

/** Below the stories: each subject that is on brings one more story a week. */
export function Subjects({ age, player: { picks }, dispatch }: Props) {
  const { byAge, strings } = useText();
  const names = byAge[age].subjects;
  // Subjects with stories come first. The rest shows what is on its way.
  // Young children take every picture for a button, so they only see what they can use.
  const shown = ALL_SUBJECTS.filter((s) => age !== '8-12' || isOpen(age, s));
  const order = shown.sort((a, b) => Number(isOpen(age, b)) - Number(isOpen(age, a)));
  const toggle = (subject: SubjectId) =>
    dispatch({ type: 'pickSubjects', picks: picks.includes(subject) ? picks.filter((s) => s !== subject) : [...picks, subject] });

  return (
    <section className="subject-section">
      <h2 className="section-title">{strings.subjectsTitle}</h2>
      <p>{strings.subjectsNote}</p>
      <ul className="subjects">
        {order.map((subject) => {
          const included = subject === INCLUDED_SUBJECT;
          const open = isOpen(age, subject);
          const on = included || picks.includes(subject);
          // One other subject always stays on.
          const locked = included || !open || (on && picks.length === 1);
          const note = included ? strings.subjectIncluded : !open ? strings.subjectSoon : on ? strings.subjectPicked : strings.subjectPick;
          return (
            <li key={subject} data-in>
              <button
                className="subject"
                data-included={included}
                data-soon={!open}
                aria-pressed={on}
                aria-disabled={locked}
                onClick={() => !locked && toggle(subject)}
              >
                {age === '41-75' ? <SubjectIcon age={age} subject={subject} /> : <SubjectPicture age={age} subject={subject} />}
                <span className="subject-text">
                  <strong>{names[subject]}</strong>
                  {/* The plus and the tick say the same to the eye. */}
                  <span className={open && !included ? 'unseen' : undefined}>{note}</span>
                </span>
                {open && (
                  <span className="check">
                    <Icon name={on ? 'tick' : 'plus'} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
