import { useState, type MouseEvent } from 'react';
import type { AgeSet } from '../content/problems';
import { WEEKS_KEPT, type Action, type Player } from '../game/progress';
import type { Side } from '../game/story';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { Lens } from './Lens';
import { Road } from './Road';
import { useReadAloud } from './speech';
import { Speaker } from './Story';
import { useText } from './text';
import { useFreshScreen } from './useFreshScreen';
import { useSounds } from './useSounds';
import { useSwipe } from './useSwipe';

const STEPS = 3;
const ROAD: Side[] = ['left', 'right', 'left'];

interface Props {
  age: AgeSet;
  player: Player;
  dispatch: (action: Action) => void;
}

interface StepProps extends Props {
  /** The answer on the practice card, once there is one. */
  picked: Side;
  onBack: () => void;
  onNext: () => void;
}

/** How the app works, in three steps, for a new player. The settings open it again. */
export function Guide(props: Props) {
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<Side>('left');
  const ref = useFreshScreen(String(step));
  const turn = { ...props, picked, onBack: () => setStep(step - 1), onNext: () => setStep(step + 1) };
  return (
    <section className="guide" ref={ref}>
      {step === 1 && (
        <Try
          {...props}
          onPick={(side) => {
            setPicked(side);
            setStep(2);
          }}
        />
      )}
      {step === 2 && <Both {...turn} />}
      {step === 3 && <End {...turn} />}
    </section>
  );
}

function Bar({ age, player, dispatch, step, text, onBack }: Props & { step: number; text: string; onBack?: () => void }) {
  const { strings } = useText();
  useReadAloud(text, age, player);
  return (
    <header className="bar">
      {onBack && (
        <button className="icon-button" aria-label={strings.back} onClick={onBack}>
          <Icon name="left" />
        </button>
      )}
      <div className="swipes" role="img" aria-label={strings.guideStep(step, STEPS)}>
        {Array.from({ length: STEPS }, (_, i) => (
          <span key={i} data-done={i < step} />
        ))}
      </div>
      <Speaker text={text} age={age} voice={player.voice} />
      {step < STEPS && (
        <button className="quiet skip" onClick={() => dispatch({ type: 'guide', open: false })}>
          {strings.guideSkip}
        </button>
      )}
    </header>
  );
}

/** Morning on one side and evening on the other, in the colours of the two answers. */
function DayPicture() {
  return (
    <span className="picture day" aria-hidden="true">
      <svg viewBox="0 0 160 170">
        <circle cx="80" cy="80" r="30" />
        <path className="rays" d="M80 34V22M112.5 47.5l8.5-8.5M126 80h12M112.5 112.5l8.5 8.5M47.5 112.5l-8.5 8.5M34 80H22M47.5 47.5l-8.5-8.5" />
      </svg>
      <svg viewBox="0 0 160 170">
        <path d="M84 40a40 40 0 1 0 34 60 35 35 0 0 1-34-60z" />
        <path d="M118 34l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM40 24l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
      </svg>
      <svg className="hill" viewBox="0 0 320 60" preserveAspectRatio="none">
        <path d="M0 22Q70 -8 160 14T320 12V60H0z" />
      </svg>
    </span>
  );
}

function Try({ age, player, dispatch, onPick }: Props & { onPick: (side: Side) => void }) {
  const { byAge, strings } = useText();
  const sounds = useSounds(age, player);
  const onLeave = (side: Side) => sounds(`swipe-${side}`, 0);
  const { ref, handlers, flyOut } = useSwipe(onPick, { onLeave });
  // As on the cards of a story: keyboards and screen readers get the answer without the motion.
  const onClick = (side: Side) => (event: MouseEvent) => {
    if (event.detail > 0) return flyOut(side);
    onLeave(side);
    onPick(side);
  };
  const title = byAge[age].guideTry(player.name);
  const labels = { left: strings.guideLeft, right: strings.guideRight };
  const text = `${title}. ${strings.guideCard} ${strings.either(labels.left, labels.right)}`;
  return (
    <div className="play">
      <Bar age={age} player={player} dispatch={dispatch} step={1} text={text} />
      <FocusedHeading className="center">{title}</FocusedHeading>
      <div className="deck">
        <article className="card" ref={ref} data-testid="card" {...handlers}>
          <DayPicture />
          <div className="card-text">
            <h2 className="card-title">{strings.guideCard}</h2>
          </div>
        </article>
      </div>
      <p className="hint">{byAge[age].swipeHint}</p>
      <div className="choices">
        {(['left', 'right'] as const).map((side) => (
          <button key={side} data-side={side} onClick={onClick(side)}>
            <Icon name={side} />
            {labels[side]}
          </button>
        ))}
      </div>
    </div>
  );
}

function Both({ age, player, dispatch, picked, onBack, onNext }: StepProps) {
  const { byAge, strings } = useText();
  const { guideBoth } = byAge[age];
  return (
    <div className="play">
      <Bar {...{ age, player, dispatch, onBack }} step={2} text={[`${strings.guideBothTitle}.`, ...guideBoth].join(' ')} />
      <FocusedHeading className="center">{strings.guideBothTitle}</FocusedHeading>
      <div className="panel guide-both" data-in>
        <div className="pause-lens">
          <Lens overlap={1} tight core />
          <p>
            <span className="small">{strings.guidePick}</span>
            <strong>{picked === 'left' ? strings.guideLeft : strings.guideRight}</strong>
          </p>
        </div>
        {guideBoth.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <div className="bottom sticky">
        <button className="main" onClick={onNext}>
          {strings.next}
          <Icon name="right" />
        </button>
      </div>
    </div>
  );
}

function End({ age, player, dispatch, onBack }: StepProps) {
  const { strings } = useText();
  const lines = [...strings.guideEnd, strings.weekNote(WEEKS_KEPT)];
  // Someone who opened it from the settings goes back there.
  const again = player.picks.length > 0;
  return (
    <div className="play">
      <Bar {...{ age, player, dispatch, onBack }} step={3} text={[`${strings.guideEndTitle}.`, ...lines].join(' ')} />
      <FocusedHeading className="center">{strings.guideEndTitle}</FocusedHeading>
      <ol className="panel path">
        {lines.map((line, i) => (
          <li key={line} data-in>
            <Road sides={ROAD} index={i} />
            <div>
              <p>{line}</p>
            </div>
          </li>
        ))}
      </ol>
      {!again && <p className="small center">{strings.guideLater}</p>}
      <div className="bottom sticky">
        <button className="main" onClick={() => dispatch({ type: 'guide', open: false })}>
          {again ? strings.guideClose : strings.guideDone}
          {!again && <Icon name="right" />}
        </button>
      </div>
    </div>
  );
}
