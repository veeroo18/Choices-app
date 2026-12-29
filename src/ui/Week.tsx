import type { AgeSet, Problem } from '../content/problems';
import { storyIn } from '../content/subjects';
import { nextStory, storyPoints, unfinishedStories, weekView, type Action, type Player } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { InstallOffer } from './Install';
import { Footer } from './Nav';
import { Picture } from './Picture';
import { Subjects } from './Subjects';
import { useText } from './text';
import { go } from './useRoute';
import { WeekMarks } from './WeekMarks';

interface Props {
  age: AgeSet;
  player: Player;
  today: string;
  dispatch: (action: Action) => void;
}

export function Week({ age, player, today, dispatch }: Props) {
  const { byAge, strings } = useText();
  const text = byAge[age];
  const { week, stories, done, saved, finishedBefore, moreWritten } = weekView(player, age, today);
  const allDone = stories.length > 0 && done === stories.length;
  const back = player.backOn === today;
  const started = unfinishedStories(player);
  const next = nextStory(player, age, today);

  const open = (story: Problem) => {
    dispatch({ type: 'openStory', storyId: story.id });
    go('story');
  };
  const item = (story: Problem, until?: string | null) => (
    <StoryItem
      key={story.id}
      age={age}
      story={story}
      endings={player.stories[story.id]?.endings.length ?? 0}
      now={story === next}
      started={started.includes(story.id)}
      until={until}
      onOpen={() => open(story)}
    />
  );

  // Until the first story is finished, the way to what the app is for stays at the top.
  const fresh = Object.keys(player.stories).length === 0;
  // Young children get no page to read. Their parents find it in the settings.
  const about = age !== '8-12' && (
    <button className="outline" onClick={() => dispatch({ type: 'guide', open: true })}>
      {strings.guideLink}
    </button>
  );

  return (
    <div className="page week" key={week}>
      <header className="week-head">
        <div>
          <p className="hello">
            {strings.hello(player.name)}
            {storyPoints(player) > 0 && (
              <span className="point-tag">
                <Icon name="point" />
                {strings.points(storyPoints(player))}
              </span>
            )}
          </p>
          <FocusedHeading>{back ? strings.welcomeBack : allDone ? text.weekDone : text.week}</FocusedHeading>
        </div>
        <WeekMarks done={done} total={stories.length} label={strings.doneOf(done, stories.length)} />
      </header>
      {started.length > 0 ? <p>{strings.carryOnNote}</p> : back && <p>{strings.welcomeBackNote}</p>}
      {fresh && about}
      <ol className="stories">{stories.map((s) => item(s))}</ol>
      <p className="small">
        {!stories.length ? strings.nothingNew : allDone ? strings.weekDoneNote : strings.weekNote}
      </p>

      <InstallOffer />

      {saved.length > 0 && (
        <details open={saved.some((s) => s.story === next)}>
          <summary>{strings.saved(saved.length)}</summary>
          <ol className="stories plain">{saved.map((s) => item(s.story, s.until))}</ol>
        </details>
      )}
      {finishedBefore.length > 0 && (
        <details open={finishedBefore.some((s) => s === next)}>
          <summary>{strings.finishedBefore(finishedBefore.length)}</summary>
          <ol className="stories plain">{finishedBefore.map((s) => item(s))}</ol>
        </details>
      )}

      <Subjects age={age} player={player} dispatch={dispatch} />

      <section className="test-box">
        <strong>{strings.testVersion}</strong>
        {!moreWritten && <p className="small">{strings.testNoMore}</p>}
        {moreWritten && (
          <button className="outline" onClick={() => dispatch({ type: 'openNextWeek' })}>
            {strings.testNextWeek}
          </button>
        )}
      </section>
      {!fresh && about}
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
  /** The last day of a saved story. */
  until?: string | null;
  onOpen: () => void;
}

function StoryItem({ age, story, endings, now, started, until, onOpen }: ItemProps) {
  const { byAge, strings, language } = useText();
  const shown = storyIn(story, language);
  const text = byAge[age];
  const done = endings > 0;
  const total = Object.keys(story.endings).length;
  // The length is the same for every story, so only the next one says it.
  const note = started
    ? strings.partWay
    : done
      ? strings.endingsFound(endings, total)
      : until
        ? strings.hereUntil(until)
        : now && strings.storyLength;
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
          <strong lang={shown ? undefined : 'en'}>{(shown ?? story).title}</strong>
          {note && <span className="small">{note}</span>}
          {!shown && <span className="small">{strings.onlyEnglish}</span>}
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
