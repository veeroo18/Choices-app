import { useState } from 'react';
import type { AgeSet } from '../content/problems';
import {
  ALL_SUBJECTS,
  INCLUDED_SUBJECT,
  isOpen,
  pickableSubjects,
  picksNeeded,
  type SubjectId,
} from '../content/subjects';
import type { Action, Player } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { SubjectIcon, SubjectPicture } from './Picture';
import { useText } from './text';
import { useSounds } from './useSounds';

interface Props {
  age: AgeSet;
  player: Player;
  dispatch: (action: Action) => void;
  /** The first visit, where the player has not picked anything yet. */
  first?: boolean;
}

export function Subjects({ age, player, dispatch, first = false }: Props) {
  const { byAge, strings } = useText();
  const [picks, setPicks] = useState<SubjectId[]>(player.picks);
  const names = byAge[age].subjects;
  const needed = picksNeeded(age);
  const sounds = useSounds(age, player);
  const canSwap = pickableSubjects(age).length > needed;

  const toggle = (subject: SubjectId) => {
    const next = picks.includes(subject) ? picks.filter((s) => s !== subject) : [...picks, subject];
    if (next.length > needed) return;
    sounds(next.length > picks.length ? 'pick' : 'unpick');
    setPicks(next);
    if (!first && next.length === needed) dispatch({ type: 'pickSubjects', picks: next });
  };

  // Subjects with stories come first. The rest shows what is on its way.
  const order = [...ALL_SUBJECTS].sort((a, b) => Number(isOpen(age, b)) - Number(isOpen(age, a)));

  return (
    <div className="page">
      <FocusedHeading>{first ? strings.pickTitle(needed) : strings.subjectsTitle}</FocusedHeading>
      {first && <p>{strings.pickIntro(names[INCLUDED_SUBJECT])}</p>}
      <ul className="subjects">
        {order.map((subject) => {
          const included = subject === INCLUDED_SUBJECT;
          const open = isOpen(age, subject);
          const on = included || picks.includes(subject);
          const locked = included || !open || (!first && !canSwap) || (!on && picks.length >= needed);
          const note = included
            ? strings.subjectIncluded
            : !open
              ? strings.subjectSoon
              : on
                ? strings.subjectPicked
                : strings.subjectPick;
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
                {age === '41-75' ? (
                  <SubjectIcon age={age} subject={subject} />
                ) : (
                  <SubjectPicture age={age} subject={subject} />
                )}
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
      {first ? (
        <div className="bottom sticky">
          <p role="status" className="small center">
            {strings.picked(picks.length, needed)}
          </p>
          <button
            className="main"
            disabled={picks.length < needed}
            onClick={() => dispatch({ type: 'pickSubjects', picks })}
          >
            {strings.pickContinue}
            <Icon name="right" />
          </button>
        </div>
      ) : (
        <p className="small">{canSwap ? strings.subjectsSwap : strings.subjectsOnlyTwo}</p>
      )}
    </div>
  );
}
