import { useEffect, useState } from 'react';
import type { Problem } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { Answer, Suggest, useAnswer } from './Answer';
import { Comments, Facts, Part } from './Part';
import { Player } from './Player';
import { PlayerNotesPanel } from './PlayerNotes';
import { Recording } from './Recording';
import { partsOf, statusOf, verdicts, versionOf, type Person, type State } from './rules';
import { Approvals, History } from './Said';
import type { Dispatch } from './server';
import { GoOn, StoryBar, StoryTop, useTitleFocus } from './StoryBar';
import { Counted, Votes } from './Votes';

interface Props {
  original: Problem;
  /** The text as it is now. */
  story: Problem;
  state: State;
  me: Person;
  seen: string[];
  onSeen: (endings: string[]) => void;
  dispatch: Dispatch;
  /** The id of the next story that waits for this person. */
  next?: string;
}

/**
 * A review in two steps: play the story once, then read all of it and answer below the last line.
 * A wide screen shows both beside each other.
 */
export function Review({ original, story, state, me, seen, onSeen, dispatch, next }: Props) {
  const { id } = original;
  const version = versionOf(state, id);
  const endings = Object.keys(story.endings);
  const mine = verdicts(state, id).find((r) => r.by === me.id);
  const earlier = state.reviews.some((r) => r.by === me.id && r.storyId === id && r.version < version);
  const comments = state.comments.filter((c) => c.storyId === id);
  // Someone who knows the story already goes on with reading.
  const [step, setStep] = useState<'play' | 'read'>(earlier || endings.every((e) => seen.includes(e)) ? 'read' : 'play');
  const [before, setBefore] = useState(earlier);
  /** The answer that this person wants to change. */
  const [again, setAgain] = useState<string>();
  const answer = useAnswer(me.id, story, version, dispatch);
  const title = useTitleFocus();
  const done = mine && again !== mine.at;

  useEffect(() => {
    if (done) scrollTo(0, 0);
  }, [Boolean(done)]);

  const go = (to: typeof step) => {
    setStep(to);
    scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  };

  return (
    <main className="page story-page review">
      <StoryTop story={original} language="en" />
      <header className="story-head">
        <h1 ref={title} tabIndex={-1}>
          {typeset(story.title)}
        </h1>
      </header>

      {done ? (
        <div className="thanks">
          <div className="panel strong" role="status">
            <h2>{mine.verdict === 'approve' ? 'You approved this story' : 'You asked for changes'}</h2>
            <p>
              {mine.verdict === 'approve'
                ? 'If the text changes, it comes back to you.'
                : 'You will see it again when the text has changed.'}
            </p>
            <GoOn next={next} language="en" />
            <button
              className="quiet"
              onClick={() => {
                setAgain(mine.at);
                go('read');
              }}
            >
              Change my answer
            </button>
          </div>
          <Counted {...{ original, me, seen }} reviewed />
        </div>
      ) : (
        <>
          <p className="step" role="status">
            {step === 'play' ? 'Step 1 of 2: play it once' : 'Step 2 of 2: read all of it, then answer'}
          </p>
          <div className="columns" data-tab={step}>
            <section className="col-play">
              <Player
                key={version}
                story={story}
                seen={seen}
                onSeen={(ending) => onSeen([ending])}
                onAt={() => {}}
                next={{ label: 'Read all of it and answer', go: () => go('read') }}
              />
            </section>
            <section className="col-read">
              {version > 1 && (
                <button className="quiet" aria-pressed={before} onClick={() => setBefore(!before)}>
                  {before ? 'Hide the earlier text' : 'Show what changed'}
                </button>
              )}
              {partsOf(story).map((part) => (
                <Part key={part} {...{ part, story, state, original, before }}>
                  <Comments {...{ state, me, dispatch }} comments={comments.filter((c) => c.part === part && !c.done)} />
                  <Suggest part={part} answer={answer} />
                </Part>
              ))}
              <Facts story={story} />
              {/* It is below every ending, so whoever answers has seen them all. */}
              <Answer answer={answer} onSend={() => onSeen(endings)} />
            </section>
          </div>
        </>
      )}

      {done && statusOf(state, original) === 'listen' && (
        <Recording key={state.recordings[id].at} {...{ story, state, dispatch }} status="listen" />
      )}
      <PlayerNotesPanel story={id} me={me} />
      <details className="more-about">
        <summary>About this story</summary>
        <Approvals {...{ original, state }} />
        {done && <Votes {...{ original, me }} reviewed inOwnField own={false} />}
        <History {...{ original, state, me, dispatch }} />
      </details>

      {done ? (
        <StoryBar story={original} language="en">
          <GoOn inBar next={next} language="en" />
        </StoryBar>
      ) : (
        <StoryBar story={original} language="en">
          <button className="outline" onClick={() => go(step === 'play' ? 'read' : 'play')}>
            {step === 'play' ? 'Skip to reading' : 'Play it again'}
          </button>
        </StoryBar>
      )}
    </main>
  );
}
