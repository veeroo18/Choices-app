import { useEffect, useMemo, useState } from 'react';
import { HELPLINES, type Problem } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { follow, swipesToNewEnding, totalSwipes, type Side } from '../../src/game/story';
import { Icon } from '../../src/ui/icons';
import { Picture } from '../../src/ui/Picture';
import { useSwipe } from '../../src/ui/useSwipe';
import { SUBJECT } from './words';

type Page = 'opening' | 'card' | 'pause' | 'ending' | 'path';

interface Props {
  story: Problem;
  seen: string[];
  onSeen: (ending: string) => void;
  /** The card or ending on screen, so that the page beside it can point at it. */
  onAt: (part: string) => void;
  /** Opens the place for a review once a story is over. A translation has its own form instead. */
  onNotes?: () => void;
  /** For someone whose answer the story waits for. The two ways to answer open after every ending. */
  answer?: { ready: boolean; onApprove: () => void; onSuggest: () => void };
}

/** The story as a player gets it, with the app's own pictures, colours and swipes. */
export function Player({ story: raw, seen, onSeen, onAt, onNotes, answer }: Props) {
  const story = useMemo<Problem>(
    () => JSON.parse(JSON.stringify(raw), (k, v) => (typeof v === 'string' && k !== 'url' && k !== 'id' ? typeset(v) : v)),
    [raw],
  );
  const [swipes, setSwipes] = useState<Side[]>([]);
  const [page, setPage] = useState<Page>('opening');
  const { card, first, ending, steps } = follow(story, swipes);
  const at = page === 'opening' ? 'opening' : (card?.id ?? ending ?? 'opening');
  useEffect(() => onAt(at), [at]);

  const go = (kept: Side[]) => {
    setSwipes(kept);
    setPage(kept.length ? 'card' : 'opening');
  };
  const choose = (side: Side) => {
    const next = follow(story, [...swipes, side]);
    setSwipes([...swipes, side]);
    setPage(next.first ? 'pause' : next.ending ? 'ending' : 'card');
    if (next.ending) onSeen(next.ending);
  };
  const total = totalSwipes(story, swipes);
  const more = ending ? swipesToNewEnding(story, swipes, seen) : null;
  const another = (className: string) => (
    <button className={className} onClick={() => go(more ?? [])}>
      {more ? 'Find another ending' : 'Play again'}
      {className === 'phone-main' && <Icon name="right" />}
    </button>
  );
  const notes = (className: string) =>
    onNotes && (
      <button className={className} onClick={onNotes}>
        Write a note
        {className === 'phone-main' && <Icon name="right" />}
      </button>
    );
  /** What a reviewer does next: see the other endings, then answer. */
  const after = answer?.ready ? (
    <>
      <button className="phone-main" onClick={answer.onApprove}>
        Approve as it is
        <Icon name="tick" />
      </button>
      <button className="phone-main other" onClick={answer.onSuggest}>
        Give a suggestion
        <Icon name="right" />
      </button>
    </>
  ) : answer ? (
    <>
      {another('phone-main')}
      {notes('phone-second')}
    </>
  ) : (
    notes('phone-main')
  );
  const picture = (part: string) => (
    <Picture age={story.ageSet} storyId={story.id} subject={story.subject} at={part} />
  );

  return (
    <div className="phone" data-age={story.ageSet}>
      <div className="phone-bar">
        <span className="dots" role="img" aria-label={`Swipe ${Math.min(swipes.length + 1, total)} of ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <i key={i} data-side={swipes[i]} />
          ))}
        </span>
        <button className="tiny" disabled={page === 'opening'} onClick={() => go(swipes.slice(0, page === 'path' ? undefined : -1))}>
          Back
        </button>
        <button className="tiny" disabled={page === 'opening'} onClick={() => go([])}>
          Restart
        </button>
      </div>

      {page === 'opening' && (
        <>
          {picture('cover')}
          <div className="phone-text">
            <p>{SUBJECT[story.subject]}</p>
            <h2>{story.title}</h2>
            <p>{story.opening}</p>
          </div>
          <button className="phone-main" onClick={() => setPage('card')}>
            Begin
            <Icon name="right" />
          </button>
        </>
      )}
      {page === 'card' && card && (
        <Decision key={swipes.length} story={story} id={card.id} again={first !== null} choose={choose} />
      )}
      {page === 'pause' && card && first && (
        <>
          <div className="phone-pause">
            <p>Your first thought</p>
            <h2>{card.card[first].label}</h2>
            <p>{card.card.pause}</p>
          </div>
          <button className="phone-main" onClick={() => setPage('card')}>
            Choose again
            <Icon name="right" />
          </button>
        </>
      )}
      {page === 'ending' && ending && (
        <>
          {picture(ending)}
          <div className="phone-text">
            <h2>{story.endings[ending].title}</h2>
            <p>{story.endings[ending].text}</p>
            <p className="phone-takeaway">{story.takeaway}</p>
          </div>
          <div className="phone-end">
            {after}
            <button className="phone-second" onClick={() => setPage('path')}>
              How you got here
            </button>
          </div>
        </>
      )}
      {page === 'path' && (
        <>
          <ol className="phone-path">
            {steps.map(({ cardId, side, choice }) => (
              <li key={cardId} data-side={side}>
                <strong>{choice.label}</strong>
                <span>{choice.result}</span>
                {choice.safer && <em>The safer choice</em>}
              </li>
            ))}
            {story.help?.map((line) => (
              <li key={line}>
                <strong>{HELPLINES[line].phone}</strong>
                <span>{HELPLINES[line].text}</span>
              </li>
            ))}
          </ol>
          <div className="phone-end">
            {after}
            {(!answer || answer.ready) && another('phone-second')}
          </div>
        </>
      )}
    </div>
  );
}

function Decision(props: { story: Problem; id: string; again: boolean; choose: (side: Side) => void }) {
  const { story, id, again, choose } = props;
  const card = story.cards[id];
  const { ref, handlers, flyOut } = useSwipe(choose, { turns: Boolean(card.pause) && !again, onLeave: () => {} });
  return (
    <>
      <div className="phone-card" ref={ref} {...handlers}>
        <Picture age={story.ageSet} storyId={story.id} subject={story.subject} at={id} />
        <h2>{card.text}</h2>
      </div>
      <p className="phone-hint">
        {again ? 'Now the answer that counts' : card.pause ? 'What is your first thought?' : 'Swipe the card or tap'}
      </p>
      <div className="phone-choices">
        {(['left', 'right'] as const).map((side) => (
          <button key={side} data-side={side} onClick={() => flyOut(side)}>
            <Icon name={side} />
            {card[side].label}
          </button>
        ))}
      </div>
    </>
  );
}
