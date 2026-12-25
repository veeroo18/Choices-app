import type { AgeSet, Problem } from '../content/problems';
import { byAge, strings } from '../content/strings';
import { weekView, type Action, type Player } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { WeekMarks } from './Lens';
import { Footer } from './Nav';
import { Picture } from './Picture';
import { go } from './useRoute';

interface Props {
  age: AgeSet;
  player: Player;
  today: string;
  dispatch: (action: Action) => void;
}

export function Week({ age, player, today, dispatch }: Props) {
  const text = byAge[age];
  const { week, stories, done, waiting, finishedBefore, moreWritten } = weekView(player, age, today);
  const allDone = done === stories.length;
  const started = player.session && player.session.stage !== 'done' ? player.session.storyId : null;
  const next = stories.find((s) => s.id === started) ?? stories.find((s) => !(s.id in player.stories));

  const open = (story: Problem) => {
    dispatch({ type: 'openStory', storyId: story.id });
    go('story');
  };
  const item = (story: Problem) => (
    <StoryItem
      key={story.id}
      age={age}
      story={story}
      endings={player.stories[story.id]?.endings.length ?? 0}
      now={story === next}
      started={story.id === started}
      onOpen={() => open(story)}
    />
  );

  return (
    <div className="page week" key={week}>
      <header className="week-head">
        <FocusedHeading>{allDone ? text.weekDone : text.week}</FocusedHeading>
        <WeekMarks done={done} total={stories.length} label={strings.doneOf(done, stories.length)} />
      </header>
      {started && <p>{strings.carryOnNote}</p>}
      <ol className="stories">{stories.map(item)}</ol>
      <p className="small">{allDone ? strings.weekDoneNote : strings.weekNote}</p>

      {waiting.length > 0 && (
        <section>
          <h2>{strings.earlier}</h2>
          <ol className="stories plain">{waiting.map(item)}</ol>
        </section>
      )}
      {finishedBefore.length > 0 && (
        <section>
          <h2>{strings.finishedBefore}</h2>
          <ol className="stories plain">{finishedBefore.map(item)}</ol>
        </section>
      )}

      {allDone && (
        <section className="test-box">
          <strong>{strings.testVersion}</strong>
          <p className="small">{moreWritten ? strings.testNextWeekNote : strings.testNoMore}</p>
          {moreWritten && (
            <button className="outline" onClick={() => dispatch({ type: 'openNextWeek' })}>
              {strings.testNextWeek}
            </button>
          )}
        </section>
      )}
      <Footer />
    </div>
  );
}

interface ItemProps {
  age: AgeSet;
  story: Problem;
  endings: number;
  now: boolean;
  started: boolean;
  onOpen: () => void;
}

function StoryItem({ age, story, endings, now, started, onOpen }: ItemProps) {
  const text = byAge[age];
  const done = endings > 0;
  const total = Object.keys(story.endings).length;
  return (
    <li className="story" data-state={now ? 'now' : done ? 'done' : 'ready'} data-in>
      <button onClick={onOpen}>
        <span className="story-picture">
          <Picture age={age} storyId={story.id} subject={story.subject} at="cover" />
          {done && (
            <span className="story-tick">
              <Icon name="tick" />
            </span>
          )}
        </span>
        <span className="story-text">
          <span className="small">{text.subjects[story.subject]}</span>
          <strong>{story.title}</strong>
          <span className="small">{done ? strings.endingsFound(endings, total) : strings.storyLength}</span>
        </span>
        {now && (
          <span className="main story-start">
            {started ? strings.carryOn : done ? strings.replay : text.start}
            <Icon name="right" />
          </span>
        )}
      </button>
    </li>
  );
}
