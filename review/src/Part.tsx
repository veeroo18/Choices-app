import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HELPLINES, type Problem } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { fieldsOf, textOf, versionOf, type Person, type State } from './rules';
import type { Dispatch } from './server';
import { NOTE, partName, when } from './words';

interface PartProps {
  part: string;
  story: Problem;
  original: Problem;
  state: State;
  /** Shows what the text was one version ago. */
  before?: boolean;
  /** What people said about it, and the place to say something. */
  children: ReactNode;
}

/** One card, ending or other piece of the text, with everything a player can read there. */
export function Part({ part, story, original, state, before: showBefore = true, children }: PartProps) {
  const version = versionOf(state, story.id);
  const before = showBefore && version > 1 ? fieldsOf(textOf(state, original, version - 1), part) : null;
  const was = (path: string[]) => {
    const old = before?.find((f) => f.path.join() === path.join())?.value;
    const now = fieldsOf(story, part).find((f) => f.path.join() === path.join())?.value;
    return old !== undefined && old !== now ? <del>Before: {typeset(old)}</del> : null;
  };
  const card = story.cards[part];
  const ending = story.endings[part];
  return (
    <article className="part" id={`part-${part}`}>
      <h2>{partName(part)}</h2>
      {part === 'opening' && (
        <>
          <p>{typeset(story.opening)}</p>
          {was(['title'])}
          {was(['opening'])}
        </>
      )}
      {part === 'takeaway' && (
        <>
          <p>{typeset(story.takeaway)}</p>
          {was(['takeaway'])}
        </>
      )}
      {card && (
        <>
          <p>{typeset(card.text)}</p>
          {was(['cards', part, 'text'])}
          <div className="ways">
            {(['left', 'right'] as const).map((side) => (
              <div key={side} data-side={side}>
                <strong>{typeset(card[side].label)}</strong>
                {was(['cards', part, side, 'label'])}
                <p>{typeset(card[side].result)}</p>
                {was(['cards', part, side, 'result'])}
                <a
                  href={`#part-${card[side].next}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(`part-${card[side].next}`)?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Goes to {partName(card[side].next).toLowerCase()}
                </a>
                {card[side].safer && <span className="safer">Marked as the safer choice</span>}
              </div>
            ))}
          </div>
          {card.pause && (
            <p className="pause-line">
              <strong>Pause before the answer counts:</strong> {typeset(card.pause)}
            </p>
          )}
          {was(['cards', part, 'pause'])}
        </>
      )}
      {ending && (
        <>
          <h3>{typeset(ending.title)}</h3>
          {was(['endings', part, 'title'])}
          <p>{typeset(ending.text)}</p>
          {was(['endings', part, 'text'])}
        </>
      )}
      {children}
    </article>
  );
}

/** Where the facts come from, and what the app shows after the story. */
export function Facts({ story }: { story: Problem }) {
  return (
    <>
      {story.source && (
        <p className="note">
          Facts from{' '}
          <a href={story.source.url} target="_blank" rel="noreferrer">
            {story.source.title}
          </a>
        </p>
      )}
      {story.help?.map((line) => (
        <p key={line} className="note">
          Helpline shown after the story: {HELPLINES[line].phone}. {HELPLINES[line].text}
        </p>
      ))}
    </>
  );
}

export function Comments(props: { comments: State['comments']; state: State; me: Person; dispatch: Dispatch }) {
  const { comments, state, me, dispatch } = props;
  return comments.map((c) => (
    <div className="comment" key={c.id} data-done={c.done}>
      <p>{c.text}</p>
      <p className="note">
        {state.people.find((p) => p.id === c.by)?.name}, {when(c.at)}, version {c.version}.{' '}
        {c.kind ? `${NOTE[c.kind]}. ` : c.must ? 'Must change. ' : 'Suggestion. '}
        {c.done && 'Solved.'}
      </p>
      {(me.role === 'admin' || me.id === c.by) && (
        <button className="quiet" onClick={() => dispatch({ type: 'solve', id: c.id, done: !c.done })}>
          {c.done ? 'Open again' : 'Mark as solved'}
        </button>
      )}
    </div>
  ));
}

/** The place for a comment on one part. It goes into the record at once. */
export function AddComment({ story, part, dispatch }: { story: string; part: string; dispatch: Dispatch }) {
  const [writing, setWriting] = useState(false);
  return writing ? (
    <CommentForm
      id={`comment-${part}`}
      onCancel={() => setWriting(false)}
      onSend={async (text, must) => {
        if (await dispatch({ type: 'comment', storyId: story, part, text, must })) setWriting(false);
      }}
    />
  ) : (
    <button className="quiet" onClick={() => setWriting(true)}>
      <Icon name="plus" />
      Comment
    </button>
  );
}

function CommentForm(props: { id: string; onSend: (text: string, must: boolean) => void; onCancel: () => void }) {
  const [text, setText] = useState('');
  const [must, setMust] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) props.onSend(text.trim(), must);
      }}
    >
      <label htmlFor={props.id}>Your comment</label>
      <textarea id={props.id} ref={box} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      <label className="tick">
        <input id={`${props.id}-must`} type="checkbox" checked={must} onChange={(e) => setMust(e.target.checked)} />
        This must change before I approve
      </label>
      <div className="row">
        <button className="main" disabled={!text.trim()}>
          Add comment
        </button>
        <button type="button" className="outline" onClick={props.onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
