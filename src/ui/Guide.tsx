import { useState, type MouseEvent, type ReactNode } from 'react';
import type { AgeSet } from '../content/problems';
import { INCLUDED_SUBJECT, pickableSubjects, storiesOf, storyIn } from '../content/subjects';
import type { Action, Player } from '../game/progress';
import type { Side } from '../game/story';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { Lens } from './Lens';
import { Picture, SubjectPicture } from './Picture';
import { useReadAloud } from './speech';
import { Speaker } from './Story';
import { useText } from './text';
import { useFreshScreen } from './useFreshScreen';
import { useSounds } from './useSounds';
import { useSwipe } from './useSwipe';

const STEPS = 5;

interface Props {
  age: AgeSet;
  player: Player;
  dispatch: (action: Action) => void;
}

interface StepProps extends Props {
  onBack: () => void;
  onNext: () => void;
}

/** What the app is for and how it works, one idea on each page. The settings and the week open it again. */
export function Guide(props: Props) {
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<Side>('left');
  const ref = useFreshScreen(String(step));
  const turn = { ...props, onBack: () => setStep(step - 1), onNext: () => setStep(step + 1) };
  return (
    <section className="guide" ref={ref}>
      {step === 1 && <Why {...turn} />}
      {step === 2 && <WhatIsAStory {...turn} />}
      {step === 3 && (
        <Try
          {...turn}
          onPick={(side) => {
            setPicked(side);
            setStep(4);
          }}
        />
      )}
      {step === 4 && <Both {...turn} picked={picked} />}
      {step === 5 && <Endings {...turn} />}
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

interface PageProps extends StepProps {
  step: number;
  title: string;
  /** What is read aloud after the title. */
  text: string;
  children: ReactNode;
}

function Page({ step, title, text, children, onBack, onNext, ...props }: PageProps) {
  const { strings } = useText();
  const last = step === STEPS;
  // Someone who opened it again goes back to where they were.
  const again = props.player.picks.length > 0;
  return (
    <div className="play">
      <Bar {...props} step={step} text={`${title}. ${text}`} onBack={step > 1 ? onBack : undefined} />
      <FocusedHeading className="center">{title}</FocusedHeading>
      {children}
      {last && !again && <p className="small center">{strings.guideLater}</p>}
      <div className="bottom sticky">
        <button className="main" onClick={last ? () => props.dispatch({ type: 'guide', open: false }) : onNext}>
          {!last ? strings.next : again ? strings.guideClose : strings.guideDone}
          {!(last && again) && <Icon name="right" />}
        </button>
      </div>
    </div>
  );
}

const Lines = ({ lines }: { lines: string[] }) => lines.map((line) => <p key={line}>{line}</p>);

function Why(props: StepProps) {
  const { byAge, strings } = useText();
  const { age } = props;
  return (
    <Page {...props} step={1} title={strings.guideWhyTitle} text={[...strings.guideWhy, `${strings.guidePlan}.`].join(' ')}>
      <div className="panel guide-panel" data-in>
        <ul className="moments">
          {[INCLUDED_SUBJECT, ...pickableSubjects(age).slice(0, 2)].map((subject) => (
            <li key={subject}>
              <SubjectPicture age={age} subject={subject} />
              <span className="small">{byAge[age].subjects[subject]}</span>
            </li>
          ))}
        </ul>
        <Lines lines={strings.guideWhy} />
        <strong>{strings.guidePlan}</strong>
      </div>
    </Page>
  );
}

/** Shows how the first story of this age begins. */
function WhatIsAStory(props: StepProps) {
  const { language, strings } = useText();
  const story = storiesOf(props.age, INCLUDED_SUBJECT)[0];
  const shown = storyIn(story, language);
  const { title, opening } = shown ?? story;
  return (
    <Page {...props} step={2} title={strings.guideStoryTitle} text={`${strings.guideExample}: ${opening} ${strings.guideStory}`}>
      <div className="panel guide-story" data-in>
        <Picture age={props.age} storyId={story.id} subject={story.subject} at="cover" />
        <p className="small topic">{strings.guideExample}</p>
        <h2 lang={shown ? undefined : 'en'}>{title}</h2>
        <p lang={shown ? undefined : 'en'}>{opening}</p>
      </div>
      <p>{strings.guideStory}</p>
    </Page>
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

function Try({ age, player, dispatch, onBack, onPick }: StepProps & { onPick: (side: Side) => void }) {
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
      <Bar {...{ age, player, dispatch, onBack }} step={3} text={text} />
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

function Both({ picked, ...props }: StepProps & { picked: Side }) {
  const { byAge, strings } = useText();
  const { guideBoth } = byAge[props.age];
  return (
    <Page {...props} step={4} title={strings.guideBothTitle} text={guideBoth.join(' ')}>
      <div className="panel guide-panel" data-in>
        <div className="pause-lens">
          <Lens overlap={1} tight core />
          <p>
            <span className="small">{strings.guidePick}</span>
            <strong>{picked === 'left' ? strings.guideLeft : strings.guideRight}</strong>
          </p>
        </div>
        <Lines lines={guideBoth} />
      </div>
    </Page>
  );
}

/** One beginning, four endings, and the way that one player took. */
function EndingsPicture() {
  return (
    <svg className="endings" aria-hidden="true" viewBox="0 0 320 180">
      <path d="M160 24C160 60 84 50 84 92M160 24C160 60 236 50 236 92M84 92C84 124 40 118 40 150M84 92C84 124 120 118 120 150M236 92C236 124 200 118 200 150M236 92C236 124 280 118 280 150" />
      <path className="taken" d="M160 24C160 60 236 50 236 92C236 124 200 118 200 150" />
      <circle className="start" cx="160" cy="24" r="14" />
      <circle className="left" cx="84" cy="92" r="11" />
      <circle className="right" cx="236" cy="92" r="11" />
      <circle className="other" cx="40" cy="152" r="18" />
      <circle className="other" cx="120" cy="152" r="18" />
      <circle className="start" cx="200" cy="152" r="22" />
      <path className="tick" d="M191 152l6 7 13-14" />
      <circle className="other" cx="280" cy="152" r="18" />
    </svg>
  );
}

function Endings(props: StepProps) {
  const { strings } = useText();
  return (
    <Page {...props} step={5} title={strings.guideEndTitle} text={strings.guideEnd.join(' ')}>
      <div className="panel guide-panel" data-in>
        <EndingsPicture />
        <Lines lines={strings.guideEnd} />
      </div>
    </Page>
  );
}
