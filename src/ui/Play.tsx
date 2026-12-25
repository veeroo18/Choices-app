import { strings } from '../content/strings';
import { deckView, type Action, type Progress } from '../game/progress';
import type { Scenario } from '../game/types';
import { FocusedHeading } from './FocusedHeading';
import { Question } from './Question';

interface Props {
  progress: Progress;
  scenarios: Scenario[];
  dispatch: (action: Action) => void;
}

export function Play({ progress, scenarios, dispatch }: Props) {
  const { total, answered, smart, reviewing, current } = deckView(progress, scenarios);
  const shown = reviewing ?? current;

  return (
    <>
      <header>
        <span>{shown && strings.progress(reviewing ? answered : answered + 1, total)}</span>
        <button className="quiet" onClick={() => dispatch({ type: 'changeAge' })}>
          {strings.changeAge}
        </button>
      </header>
      <div className="progress" aria-hidden="true">
        <div style={{ transform: `scaleX(${total ? answered / total : 0})` }} />
      </div>

      {reviewing ? (
        <Feedback
          scenario={reviewing}
          side={progress.answers[reviewing.id]}
          isLast={!current}
          onNext={() => dispatch({ type: 'next' })}
        />
      ) : current ? (
        <Question
          key={current.id}
          scenario={current}
          onChoose={(side) => dispatch({ type: 'choose', scenarioId: current.id, side })}
        />
      ) : (
        <>
          <div className="message">
            <FocusedHeading>{strings.doneTitle}</FocusedHeading>
            <p>{strings.score(smart, total)}</p>
          </div>
          <button onClick={() => dispatch({ type: 'restart', scenarios })}>
            {strings.playAgain}
          </button>
        </>
      )}
    </>
  );
}

interface FeedbackProps {
  scenario: Scenario;
  side: 'left' | 'right';
  isLast: boolean;
  onNext: () => void;
}

function Feedback({ scenario, side, isLast, onNext }: FeedbackProps) {
  const option = scenario[side];
  return (
    <>
      <div className="message">
        <FocusedHeading>{option.smart ? strings.smart : strings.rethink}</FocusedHeading>
        <p className="chosen">{strings.youChose(option.label)}</p>
        <p>{option.feedback}</p>
      </div>
      <button onClick={onNext}>{isLast ? strings.seeResult : strings.next}</button>
    </>
  );
}
