import { useEffect, useState, type MouseEvent } from 'react';
import type { Language } from '../content/languages';
import { FIRST_CARD, HELPLINES, type AgeSet, type Problem } from '../content/problems';
import { isWithdrawn, storyById, storyIn } from '../content/subjects';
import { skillLevels, storyPoints, weekView, type Action, type Player, type Session } from '../game/progress';
import { follow, totalSwipes, type Position, type Side } from '../game/story';
import { FocusedHeading } from './FocusedHeading';
import { BadgePicture, GrowthPicture, SkillBar } from './Growth';
import { Icon } from './icons';
import { Lens } from './Lens';
import { Picture } from './Picture';
import { Road } from './Road';
import { canSpeak, hush, say, useReadAloud, useSpeaking, type Listener } from './speech';
import { StoryFeedback } from './StoryFeedback';
import { textIn, useText } from './text';
import { go } from './useRoute';
import { useSounds } from './useSounds';
import { useSwipe } from './useSwipe';
import { WeekMarks } from './WeekMarks';

const PAUSE_MS = 3000;

interface Props {
  age: AgeSet;
  player: Player;
  session: Session;
  today: string;
  /** The language of the player when this story has no translation in it and plays in English. */
  missingIn: Language | null;
  dispatch: (action: Action) => void;
}

interface StageProps extends Props {
  problem: Problem;
  position: Position;
}

export function Story(props: Props) {
  const { language } = useText();
  const { storyId } = props.session;
  const original = isWithdrawn(storyId) ? undefined : storyById(storyId);
  const problem = original && storyIn(original, language);
  useEffect(() => {
    if (!problem) props.dispatch({ type: 'closeStory' });
  });
  if (!problem) return null;

  const { session } = props;
  const stage = { ...props, problem, position: follow(problem, session.swipes) };
  switch (session.stage) {
    case 'opening':
      return <Opening {...stage} />;
    case 'card':
      // A new key for every swipe, so that each card enters fresh.
      return <CardStage key={session.swipes.length} {...stage} />;
    case 'pause':
      return <Pause {...stage} />;
    case 'ending':
      return <Ending {...stage} />;
    case 'path':
      return <Path {...stage} />;
    case 'done':
      return <Done {...stage} />;
  }
}

/** The way out, the swipes made so far, and reading aloud. */
function Bar({ age, player, problem, session, text }: Pick<StageProps, 'age' | 'player' | 'problem' | 'session'> & { text: string }) {
  const { strings } = useText();
  const total = totalSwipes(problem, session.swipes);
  const label = strings.swipeOf(Math.min(session.swipes.length + 1, total), total);
  return (
    <header className="bar">
      <button className="icon-button" aria-label={strings.leave} onClick={() => go('week')}>
        <Icon name="close" />
      </button>
      <div className="swipes" role="img" aria-label={label}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} data-side={session.swipes[i]} />
        ))}
      </div>
      <Speaker text={text} age={age} voice={player.voice} />
    </header>
  );
}

/** Reads the page aloud. A second tap stops it. */
export function Speaker({ text, age, voice }: Omit<Listener, 'language'> & { text: string }) {
  const { language, strings } = useText();
  const speaking = useSpeaking();
  if (!canSpeak) return null;
  return (
    <button
      className="icon-button speaker"
      aria-label={speaking ? strings.stopReading : strings.readAloud}
      data-on={speaking}
      onClick={() => (speaking ? hush() : say(text, { age, voice, language }))}
    >
      <Icon name="speak" />
    </button>
  );
}

function Opening({ age, player, problem, session, missingIn, dispatch }: StageProps) {
  const { byAge, strings } = useText();
  const text = `${problem.title}. ${problem.opening}`;
  useReadAloud(text, age, player);
  return (
    <div className="play">
      <Bar age={age} player={player} problem={problem} session={session} text={text} />
      <Picture age={age} storyId={problem.id} subject={problem.subject} at="cover" />
      <div className="play-text" data-in>
        <p className="small topic">{byAge[age].subjects[problem.subject]}</p>
        <FocusedHeading className="title">{problem.title}</FocusedHeading>
        <p>{problem.opening}</p>
        {missingIn && (
          <p className="small" lang={missingIn}>
            {textIn(missingIn).strings.storyInEnglish}
          </p>
        )}
      </div>
      <button className="main" onClick={() => dispatch({ type: 'begin' })}>
        {strings.begin}
        <Icon name="right" />
      </button>
    </div>
  );
}

function CardStage(props: StageProps) {
  // Another tab can finish the story. Its card is gone then.
  return props.position.card ? <Decision {...props} current={props.position.card} /> : null;
}

function Decision({
  age,
  player,
  problem,
  session,
  position,
  dispatch,
  current: { id, card },
}: StageProps & { current: NonNullable<Position['card']> }) {
  const { byAge, strings } = useText();
  const again = position.first !== null;
  const isFirstThought = Boolean(card.pause) && !again;
  const sounds = useSounds(age, player);
  const choose = (side: Side) => {
    dispatch({ type: 'swipe', side });
    if (isFirstThought) sounds('pause');
    // Let the card slide away before the notes of the ending.
    else if (!problem.cards[card[side].next]) setTimeout(() => sounds('ending'), 250);
  };
  const onLeave = (side: Side) => sounds(`swipe-${side}`);
  const { ref, handlers, flyOut } = useSwipe(choose, { turns: isFirstThought, onLeave });
  // Keyboards and screen readers click with detail 0. They get the answer without the motion.
  const onClick = (side: Side) => (event: MouseEvent) => {
    if (event.detail > 0) return flyOut(side);
    onLeave(side);
    choose(side);
  };

  const hint = again ? strings.againHint : isFirstThought ? strings.firstThoughtHint : byAge[age].swipeHint;
  const text = `${card.pause ? `${hint} ` : ''}${card.text} ${strings.either(card.left.label, card.right.label)}`;
  useReadAloud(text, age, player);

  return (
    <div className="play">
      <Bar age={age} player={player} problem={problem} session={session} text={text} />
      <div className="deck">
        {!card.pause && <div className="card behind" aria-hidden="true" />}
        <article className="card" ref={ref} data-testid="card" {...handlers}>
          <Picture age={age} storyId={problem.id} subject={problem.subject} at={id} />
          <div className="card-text">
            <p className="small topic">{problem.title}</p>
            <FocusedHeading className="card-title">{card.text}</FocusedHeading>
          </div>
        </article>
      </div>
      <p className="hint">{hint}</p>
      <div className="choices">
        {(['left', 'right'] as const).map((side) => (
          <button key={side} data-side={side} onClick={onClick(side)}>
            <Icon name={side} />
            {card[side].label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A short wait between the first thought and the answer that counts. */
function Pause({ age, player, problem, session, position, dispatch }: StageProps) {
  const { byAge, strings } = useText();
  const [waiting, setWaiting] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setWaiting(false), PAUSE_MS);
    return () => clearTimeout(timer);
  }, []);
  const card = position.card?.card;
  const text = `${byAge[age].pauseTitle}. ${card?.pause ?? ''}`;
  useReadAloud(text, age, player);
  if (!card || !position.first) return null;
  return (
    <div className="play">
      <Bar age={age} player={player} problem={problem} session={session} text={text} />
      <div className="panel pause">
        <FocusedHeading>{byAge[age].pauseTitle}</FocusedHeading>
        <div className="pause-lens">
          <Lens overlap={1} tight core className="merging" />
          <p>
            <span className="small">{strings.yourFirstThought}</span>
            <strong>{card[position.first].label}</strong>
          </p>
        </div>
        <p className="pause-question">{card.pause}</p>
      </div>
      <button className="main" disabled={waiting} onClick={() => dispatch({ type: 'show', stage: 'card' })}>
        {strings.chooseAgain}
        <Icon name="right" />
      </button>
    </div>
  );
}

function Ending({ age, player, problem, session, position, dispatch }: StageProps) {
  const { strings } = useText();
  const id = position.ending;
  const ending = id ? problem.endings[id] : undefined;
  const text = ending ? `${ending.title}. ${ending.text} ${problem.takeaway}` : '';
  useReadAloud(text, age, player);
  if (!id || !ending) return null;
  return (
    <div className="play">
      <Bar age={age} player={player} problem={problem} session={session} text={text} />
      <div className="ending" data-side={session.swipes.at(-1)} data-in>
        <Picture age={age} storyId={problem.id} subject={problem.subject} at={id} />
        <div className="ending-title">
          <p className="small">{strings.ending}</p>
          <FocusedHeading className="title">{ending.title}</FocusedHeading>
        </div>
      </div>
      <p className="play-text" data-in>
        {ending.text}
      </p>
      <div className="takeaway" data-in>
        <Lens overlap={0.7} />
        <strong>{problem.takeaway}</strong>
      </div>
      <StoryFeedback age={age} problem={problem} />
      <button className="main" onClick={() => dispatch({ type: 'show', stage: 'path' })}>
        {strings.seePath}
        <Icon name="right" />
      </button>
    </div>
  );
}

/** Lines of a page as sentences, so that the voice rests between them. */
const sentences = (lines: string[]) =>
  lines
    .filter(Boolean)
    .map((line) => (/[.!?।]$/.test(line) ? line : `${line}.`))
    .join(' ');

/** What each choice led to. The road bends to the side of every swipe. */
function Path({ age, player, problem, session, position, today, dispatch }: StageProps) {
  const { strings } = useText();
  const sounds = useSounds(age, player);
  const onNext = () => {
    const { done, stories } = weekView(player, age, today);
    const { levels = [], badges: earned = [] } = session.gained ?? {};
    const firstTime = player.stories[problem.id]?.endings.length === 1;
    if (firstTime && done === stories.length && stories.some((s) => s.id === problem.id)) sounds('week');
    else if (levels.length) sounds('level');
    else if (earned.length) sounds('badge');
    dispatch({ type: 'show', stage: 'done' });
  };
  const text = sentences([
    strings.pathTitle,
    ...position.steps.flatMap(({ choice }) => [choice.label, choice.result, choice.safer ? strings.safer : '']),
  ]);
  useReadAloud(text, age, player);
  return (
    <div className="play">
      <Bar age={age} player={player} problem={problem} session={session} text={text} />
      <FocusedHeading className="center">{strings.pathTitle}</FocusedHeading>
      <ol className="panel path">
        {position.steps.map(({ cardId, side, choice, first }, i) => (
          <li key={cardId} data-in>
            <Road sides={position.steps.map((s) => s.side)} index={i} />
            <div>
              <strong>{choice.label}</strong>
              {first && (
                <span className="small">
                  {first === choice ? strings.sameThought : strings.firstThought(first.label)}
                </span>
              )}
              <p>{choice.result}</p>
              {choice.safer && (
                <span className="safer" data-side={side}>
                  <Icon name="tick" />
                  {strings.safer}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
      <button className="main" onClick={onNext}>
        {strings.next}
        <Icon name="right" />
      </button>
    </div>
  );
}

function Done({ age, player, problem, session, today, dispatch }: StageProps) {
  const { badges, byAge, helplines, skills, strings } = useText();
  const found = player.stories[problem.id]?.endings ?? [];
  const endings = Object.keys(problem.endings);
  const canFindMore = endings.some((id) => !found.includes(id));
  const { firstFinish, newEnding } = session.gained ?? {};
  const foundAnother = newEnding && !firstFinish;
  const point = firstFinish ? strings.pointEarned(storyPoints(player)) : '';
  const { done, stories } = weekView(player, age, today);
  const levels = session.gained?.levels ?? [];
  const newBadges = session.gained?.badges ?? [];
  const lastCard = follow(problem, session.swipes).steps.at(-1)?.cardId;
  const skill = levels[0]?.skill ?? problem.cards[lastCard ?? FIRST_CARD].skill;
  const levelLines = levels.map(({ skill, level }) => strings.levelUp(skills[skill].name, level));
  const endingLine = canFindMore ? strings.newEnding : strings.allEndings;
  // A replay is for its new ending, so that comes first there.
  const [title, ...more] = [
    ...(foundAnother ? [endingLine] : []),
    ...levelLines,
    ...(levelLines.length || foundAnother ? [] : [canFindMore ? strings.storyFinished : strings.allEndings]),
  ];
  const text = sentences([
    title,
    point,
    ...more,
    ...newBadges.map((badge) => `${strings.newBadge}: ${badges[badge].name}`),
    ...(problem.help ? [strings.helpTitle, ...problem.help.map((l) => `${HELPLINES[l].phone}: ${helplines[l]}`)] : []),
    strings.endingsFound(found.length, endings.length),
    strings.doneOf(done, stories.length),
  ]);
  useReadAloud(text, age, player);
  // The story is over, so the back button of the phone must not open it again.
  const finish = () => {
    dispatch({ type: 'closeStory' });
    go('week', true);
  };
  return (
    <div className="play">
      <header className="bar end">
        <Speaker text={text} age={age} voice={player.voice} />
      </header>
      <div className="level">
        <FocusedHeading>{title}</FocusedHeading>
        {point && (
          <p className="point" data-in>
            <Icon name="point" />
            {point}
          </p>
        )}
        {more.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <div className="g-page level-picture">
          <GrowthPicture age={age} player={player} fresh={session.gained?.firstFinish}>
            <div className="g-line">
              <h3>{skills[skill].name}</h3>
              <strong>{strings.level(skillLevels(player.stories)[skill].level)}</strong>
            </div>
            <SkillBar skill={skill} player={player} />
          </GrowthPicture>
        </div>
        {newBadges.length > 0 && (
          <ul className="new-badges">
            {newBadges.map((badge) => (
              <li key={badge} data-in>
                <BadgePicture badge={badge} size={48} />
                <span>
                  <span className="small">{strings.newBadge}</span>
                  <strong>{badges[badge].name}</strong>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {problem.help && (
        <section className="help">
          <h2>{strings.helpTitle}</h2>
          <ul>
            {problem.help.map((line) => (
              <li key={line}>
                <a href={`tel:${HELPLINES[line].phone}`}>{HELPLINES[line].phone}</a>
                <span className="small">{helplines[line]}</span>
              </li>
            ))}
          </ul>
          {problem.source && (
            <p className="small">
              {strings.factSource}:{' '}
              <a href={problem.source.url} target="_blank" rel="noreferrer">
                {problem.source.title}
              </a>
            </p>
          )}
        </section>
      )}
      <section className="panel stack-small">
        <div className="row">
          <strong>{strings.endingsFound(found.length, endings.length)}</strong>
          <span className="ending-marks" aria-hidden="true">
            {endings.map((id, i) => (
              <i key={id} data-found={i < found.length} />
            ))}
          </span>
        </div>
        <div className="row">
          <strong>{strings.doneOf(done, stories.length)}</strong>
          <WeekMarks done={done} total={stories.length} />
        </div>
      </section>
      <div className="bottom">
        <button className="main" onClick={finish}>
          {byAge[age].finish}
        </button>
        {canFindMore && (
          <button className="quiet" onClick={() => dispatch({ type: 'replay' })}>
            {byAge[age].otherEnding}
          </button>
        )}
      </div>
    </div>
  );
}
