import { useState } from 'react';
import type { AgeSet, Problem } from '../content/problems';
import { ALL_SUBJECTS, INCLUDED_SUBJECT, storyById, storyIn, type SubjectId } from '../content/subjects';
import { earnedBadges, type EarnedBadge, type Habit, type Moment } from '../game/badges';
import { needsParent, nextStory, type Action, type Answer, type Learnt, type Player } from '../game/progress';
import { follow } from '../game/story';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { Medal, TwoPeople } from './Medal';
import { SubjectIcon } from './Picture';
import { badgeName, useText } from './text';
import { go } from './useRoute';

/** Days of a week that are filled in, so that the answers can be read without words. */
const OFTEN: Partial<Record<Answer, number>> = { often: 6, sometimes: 3, depends: 3, rarely: 1 };
const ADULT_ANSWERS: Answer[] = ['often', 'sometimes', 'rarely', 'unsure'];
const TEEN_ANSWERS: Answer[] = ['often', 'depends', 'rarely'];
const CHILD_ANSWERS = ['yes', 'notYet', 'unsure'] as const;
const LEARNT: Learnt[] = ['new', 'knew', 'use'];

interface Props {
  age: AgeSet;
  player: Player;
  today: string;
  dispatch: (action: Action) => void;
}

/**
 * What the player did in the stories, in their own choices, and their own answer to whether it is
 * like that in real life. The app never says who they are, what is missing or how far they have to go.
 */
export function MyPage({ age, player, today, dispatch }: Props) {
  const { byAge, strings } = useText();
  const badges = earnedBadges(player.stories);
  const finished = Object.keys(player.stories).flatMap((id) => storyById(id) ?? []);
  return (
    <div className="page my-page">
      <FocusedHeading>{strings.myPage}</FocusedHeading>
      {badges.length ? (
        <Badges age={age} player={player} badges={badges} dispatch={dispatch} />
      ) : (
        <FirstBadge age={age} player={player} today={today} latest={finished.at(-1)} dispatch={dispatch} />
      )}
      {finished.length > 0 && <Takeaways age={age} player={player} finished={finished} dispatch={dispatch} />}
      <button className="talk-start" onClick={() => go('talk')}>
        <TwoPeople />
        <span>{byAge[age].me.talk}</span>
        <Icon name="right" />
      </button>
    </div>
  );
}

function Quote({ moment: { storyId, cardId, side } }: { moment: Moment }) {
  const { language } = useText();
  const original = storyById(storyId);
  const story = original && storyIn(original, language);
  const shown = story ?? original;
  const choice = shown?.cards[cardId]?.[side];
  if (!choice) return null;
  return (
    <blockquote lang={story ? undefined : 'en'}>
      <p>{/^[“"]/.test(choice.label) ? choice.label : `“${choice.label}”`}</p>
      <cite>{shown.title}</cite>
    </blockquote>
  );
}

/** Before the first badge: the latest choice, and how a badge is earned. */
function FirstBadge({ age, player, today, latest, dispatch }: Props & { latest?: Problem }) {
  const { strings } = useText();
  const record = latest && player.stories[latest.id];
  const step = record && follow(latest, record.firstSwipes ?? record.lastSwipes).steps.at(-1);
  const next = nextStory(player, age, today);
  return (
    <section className="panel my-choices">
      {step && (
        <>
          <p className="small">{strings.latest}</p>
          <Quote moment={{ storyId: latest.id, cardId: step.cardId, side: step.side }} />
        </>
      )}
      <p>{strings.firstBadge}</p>
      {next && (
        <button
          className="main"
          onClick={() => {
            dispatch({ type: 'openStory', storyId: next.id });
            go('story');
          }}
        >
          {strings.playNext}
          <Icon name="right" />
        </button>
      )}
    </section>
  );
}

type BadgesProps = Omit<Props, 'today'> & { badges: EarnedBadge[] };

function Badges({ age, player, badges, dispatch }: BadgesProps) {
  const text = useText();
  const { strings } = text;
  const [habit, setHabit] = useState<Habit>();
  const open = badges.find((b) => b.habit === habit) ?? badges[0];
  return (
    <section aria-label={strings.badgesTitle}>
      <div className="medals">
        {badges.map(({ habit, rank }) => (
          <button key={habit} aria-pressed={habit === open.habit} onClick={() => setHabit(habit)}>
            <Medal habit={habit} rank={rank} />
            {badgeName(text, habit, rank)}
          </button>
        ))}
      </div>
      <OpenBadge key={open.habit} age={age} player={player} badge={open} dispatch={dispatch} />
    </section>
  );
}

function OpenBadge({ age, player, badge, dispatch }: Omit<BadgesProps, 'badges'> & { badge: EarnedBadge }) {
  const text = useText();
  const { badges, byAge, strings } = text;
  const { habit, rank, moments, others } = badge;
  const { act, why } = badges[habit];
  // Adults also see a time they chose something else. Being tricked is no fault, so never from cyber security.
  const other = needsParent(age) ? undefined : others.find((m) => storyById(m.storyId)?.subject !== INCLUDED_SUBJECT);
  return (
    <div className="panel my-choices" data-in>
      <h2>{badgeName(text, habit, rank)}</h2>
      <p>{strings.inStories(act, moments.length)}</p>
      <p className="small">{why}</p>
      <h3 className="small">{byAge[age].me.chose}</h3>
      {moments.slice(0, other ? 1 : 2).map((m) => (
        <Quote key={m.storyId} moment={m} />
      ))}
      {other && (
        <>
          <h3 className="small">{strings.anotherTime}</h3>
          <Quote moment={other} />
        </>
      )}
      <RealLife age={age} habit={habit} saved={player.said[habit]} dispatch={dispatch} />
    </div>
  );
}

interface RealLifeProps {
  age: AgeSet;
  habit: Habit;
  saved?: Answer;
  dispatch: (action: Action) => void;
}

/** The player's own answer. Nothing is said back, and under 18 nothing is kept unless a teenager asks for it. */
function RealLife({ age, habit, saved, dispatch }: RealLifeProps) {
  const { byAge, strings } = useText();
  const [draft, setDraft] = useState<string>();
  const teen = age === '13-17';
  const child = age === '8-12';
  const answers: readonly (keyof typeof strings.answers)[] = child ? CHILD_ANSWERS : teen ? TEEN_ANSWERS : ADULT_ANSWERS;
  const chosen = draft ?? saved;
  const say = (answer: Answer | null) => dispatch({ type: 'say', habit, answer });
  return (
    <div className="real-life" role="group" aria-label={byAge[age].me.ask}>
      <h3>{byAge[age].me.ask}</h3>
      <div className="answers">
        {answers.map((answer) => (
          <button
            key={answer}
            className="outline"
            aria-pressed={chosen === answer}
            onClick={() => (needsParent(age) ? setDraft(answer) : say(answer as Answer))}
          >
            {!child && <Days filled={OFTEN[answer as Answer]} />}
            {strings.answers[answer]}
          </button>
        ))}
      </div>
      {teen && chosen && (
        <div className="row">
          {chosen === saved ? (
            <span className="small">{strings.kept}</span>
          ) : (
            <button className="link" onClick={() => say(chosen as Answer)}>
              {strings.keep}
            </button>
          )}
          <button
            className="link"
            onClick={() => {
              setDraft(undefined);
              if (saved) say(null);
            }}
          >
            {strings.clear}
          </button>
        </div>
      )}
    </div>
  );
}

function Days({ filled }: { filled?: number }) {
  return (
    <span className="days" aria-hidden="true">
      {filled ? Array.from({ length: 7 }, (_, i) => <i key={i} data-on={i < filled} />) : '?'}
    </span>
  );
}

function Takeaways({ age, player, finished, dispatch }: Omit<Props, 'today'> & { finished: Problem[] }) {
  const { language, strings } = useText();
  const subjects = ALL_SUBJECTS.filter((id) => finished.some((s) => s.subject === id));
  const [picked, setPicked] = useState<SubjectId>();
  const [at, setAt] = useState(0);
  const [told, setTold] = useState<string[]>([]);
  const subject = picked ?? finished.at(-1)!.subject;
  const stories = finished.filter((s) => s.subject === subject).reverse();
  const story = stories[at % stories.length];
  const shown = storyIn(story, language);
  return (
    <section>
      <h2>{strings.takeawaysTitle}</h2>
      <div className="topics">
        {subjects.map((id) => (
          <button
            key={id}
            aria-pressed={id === subject}
            onClick={() => {
              setPicked(id);
              setAt(0);
            }}
          >
            <SubjectIcon age={age} subject={id} />
            {strings.topics[id]}
          </button>
        ))}
      </div>
      <div className="panel my-takeaway">
        <p key={story.id} lang={shown ? undefined : 'en'} data-in>
          {(shown ?? story).takeaway}
        </p>
        <div className="answers">
          {needsParent(age) ? (
            <button
              className="outline"
              aria-pressed={told.includes(story.id)}
              onClick={() => setTold(told.includes(story.id) ? told.filter((id) => id !== story.id) : [...told, story.id])}
            >
              {strings.learnt.friend}
            </button>
          ) : (
            LEARNT.map((learnt) => (
              <button
                key={learnt}
                className="outline"
                aria-pressed={player.learnt[story.id] === learnt}
                onClick={() => dispatch({ type: 'learn', storyId: story.id, learnt })}
              >
                {strings.learnt[learnt]}
              </button>
            ))
          )}
        </div>
        {stories.length > 1 && (
          <button className="link next" aria-label={strings.nextTakeaway} onClick={() => setAt((at + 1) % stories.length)}>
            {strings.countOf((at % stories.length) + 1, stories.length)}
            <Icon name="right" />
          </button>
        )}
      </div>
    </section>
  );
}
