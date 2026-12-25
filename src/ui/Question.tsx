import type { MouseEvent } from 'react';
import { strings } from '../content/strings';
import type { Scenario, Side } from '../game/types';
import { FocusedHeading } from './FocusedHeading';
import { useSwipe } from './useSwipe';

interface Props {
  scenario: Scenario;
  onChoose: (side: Side) => void;
}

export function Question({ scenario, onChoose }: Props) {
  const { ref, handlers, flyOut } = useSwipe(onChoose);

  // Keyboards and screen readers click with detail 0. They get the answer without the motion.
  const onClick = (side: Side) => (event: MouseEvent) =>
    event.detail === 0 ? onChoose(side) : flyOut(side);

  return (
    <>
      <div className="stack">
        <div className="card behind" aria-hidden="true" />
        <div className="card" ref={ref} data-testid="card" {...handlers}>
          <span className="swipe-label left" aria-hidden="true">
            {scenario.left.label}
          </span>
          <span className="swipe-label right" aria-hidden="true">
            {scenario.right.label}
          </span>
          <div className="card-text">
            <p className="topic">{scenario.topic}</p>
            <FocusedHeading>{scenario.situation}</FocusedHeading>
          </div>
        </div>
      </div>
      <p className="hint">{strings.swipeHint}</p>
      <div className="answers">
        <button className="tonal" onClick={onClick('left')}>
          {scenario.left.label}
        </button>
        <button className="tonal" onClick={onClick('right')}>
          {scenario.right.label}
        </button>
      </div>
    </>
  );
}
