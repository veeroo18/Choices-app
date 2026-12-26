import { useState, type ReactNode, type RefObject } from 'react';
import type { AgeSet } from '../content/problems';
import { storyById, type SubjectId } from '../content/subjects';
import { HABITS, type Habit } from '../game/badges';
import type { Player } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { Medal, TwoPeople } from './Medal';
import { useText } from './text';
import { useFreshScreen } from './useFreshScreen';
import { go } from './useRoute';

/**
 * Two people and one phone. Each says when they saw the other do something good, and then both
 * answer one question. It shows nothing from the player's page, and nothing is kept.
 */
export function Talk({ age, player }: { age: AgeSet; player: Player }) {
  const { badges, byAge, strings } = useText();
  const { me } = byAge[age];
  const [step, setStep] = useState(0);
  const [habit, setHabit] = useState<Habit>(HABITS[0]);
  const ref = useFreshScreen(String(step));

  const latest = Object.keys(player.stories).at(-1);
  const subject = latest && storyById(latest)?.subject;
  const questions: Partial<Record<SubjectId, string>> = { 'cyber-security': strings.rushed, finances: strings.tooQuickly };
  const close = () => go('growth', true);

  const pick = (turn: string, question: string) => (
    <>
      <p className="small">{turn}</p>
      <FocusedHeading>{question}</FocusedHeading>
      <div className="acts">
        {HABITS.map((h) => (
          <button
            key={h}
            onClick={() => {
              setHabit(h);
              setStep(step + 1);
            }}
          >
            <Medal habit={h} />
            {badges[h].act}
          </button>
        ))}
      </div>
    </>
  );
  const big = (picture: ReactNode, title: string, next: string, small?: string, note?: string) => (
    <>
      <div className="talk-big" data-in>
        {picture}
        {small && <p className="small">{small}</p>}
        <FocusedHeading>{title}</FocusedHeading>
        {note && <p>{note}</p>}
      </div>
      <button className="main" onClick={() => (step === 5 ? close() : setStep(step + 1))}>
        {next}
        <Icon name="right" />
      </button>
    </>
  );
  const screens = [
    () => pick(me.firstTurn, me.sawMe),
    () => big(<Medal habit={habit} />, strings.iSaw, strings.swap, undefined, strings.tellMoment),
    () => pick(me.yourTurn, me.sawThem),
    () => big(<Medal habit={habit} />, strings.iSaw, strings.oneMore, undefined, strings.tellMoment),
    () => big(<TwoPeople />, (subject && questions[subject]) ?? me.heard, strings.done, strings.bothAnswer),
    () =>
      age === '8-12'
        ? big(<TwoPeople />, strings.noticeOne, strings.close, strings.forGrownUp, strings.tellThem)
        : big(<TwoPeople />, strings.goodTalk, strings.close, undefined, strings.nothingSaved),
  ];
  return (
    <div className="play talk" ref={ref as RefObject<HTMLDivElement>} key={step}>
      <header>
        <button className="icon-button" aria-label={strings.close} onClick={close}>
          <Icon name="close" />
        </button>
        <span className="talk-steps" aria-hidden="true">
          {screens.map((_, i) => (
            <i key={i} data-on={i <= step} />
          ))}
        </span>
      </header>
      {screens[step]()}
    </div>
  );
}
