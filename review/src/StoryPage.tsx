import { useContext, useEffect, useRef, useState } from 'react';
import { HELPLINES, type Problem } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { Suggest } from './Answer';
import { clipName, clipsOf } from './clips';
import { Notes } from './Notes';
import { PathMap } from './PathMap';
import { Recognition } from './recognition';
import { Counted, Votes } from './Votes';
import { Player } from './Player';
import { PlayerNotesPanel } from './PlayerNotes';
import {
  approvals,
  canReview,
  SUBJECT_ROLES,
  fieldsOf,
  inField,
  isExpert,
  partsOf,
  statusOf,
  textOf,
  verdicts,
  versionOf,
  type Person,
  type State,
} from './rules';
import { Server, type Dispatch } from './server';
import { GoOn, StoryBar, StoryTop, useTitleFocus } from './StoryBar';
import { ReviewSteps } from './Welcome';
import { StatusChip } from './StatusChip';
import { NOTE, partName, ROLE, when } from './words';

interface Props {
  original: Problem;
  state: State;
  me: Person;
  seen: string[];
  onSeen: (ending: string) => void;
  dispatch: Dispatch;
  /** The id of the next story that waits for this person. */
  next?: string;
}

const TABS = { play: 'Play', read: 'Read every path', decide: 'Decide' };

export function StoryPage({ original, state, me, seen, onSeen, dispatch, next }: Props) {
  const { id } = original;
  const story = textOf(state, original);
  const version = versionOf(state, id);
  const [tab, setTab] = useState<keyof typeof TABS>('play');
  const [at, setAt] = useState('opening');
  const [editing, setEditing] = useState(false);
  const [noting, setNoting] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const title = useTitleFocus();
  const comments = state.comments.filter((c) => c.storyId === id);
  const decided = verdicts(state, id).some((r) => r.by === me.id);

  const author = state.people.find((p) => p.id === state.authors[id]);
  const open = comments.filter((c) => !c.done);
  /** Tells the record once, because a review only counts after every ending. */
  const allSeen =
    me.role !== 'admin' &&
    Object.keys(original.endings).every((e) => seen.includes(e)) &&
    !state.played.some((p) => p.by === me.id && p.storyId === id);
  useEffect(() => {
    if (allSeen) dispatch({ type: 'played', storyId: id });
  }, [allSeen, id]);
  useEffect(() => {
    if (decided) setSuggesting(false);
  }, [decided]);

  /** The record knows it when someone played on another device, or an earlier version. */
  const played = state.played.some((p) => p.by === me.id && p.storyId === id);
  const left = played ? 0 : Object.keys(original.endings).filter((e) => !seen.includes(e)).length;
  const deciding = canReview(state, original, me) && !decided;

  const show = (part: keyof typeof TABS) => {
    setTab(part);
    scrollTo(0, 0);
  };

  return (
    <main className="page story-page">
      <StoryTop story={original} language="en" />
      <header className="story-head">
        <div>
          <h1 ref={title} tabIndex={-1}>
            {typeset(story.title)}
          </h1>
          <p>
            Version {version}.
            {author && ` Written by ${author.name}.`}
          </p>
        </div>
        <StatusChip status={statusOf(state, original)} />
      </header>

      <PlayerNotesPanel story={id} me={me} />

      {canReview(state, original, me) && (
        <ReviewSteps
          seen={seen.length}
          endings={Object.keys(story.endings).length}
          decided={decided}
        />
      )}

      <div className="tabs" role="group" aria-label="Parts of this page">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => (
          <button key={t} data-part={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {TABS[t]}
            {t === 'read' && open.length > 0 && <span className="count">{open.length}</span>}
          </button>
        ))}
      </div>

      <div className="columns" data-tab={tab}>
        <section className="col-play">
          <div hidden={noting}>
            <Player
              key={version}
              story={story}
              seen={seen}
              onSeen={onSeen}
              onAt={setAt}
              onNotes={() => {
                setNoting(true);
                scrollTo(0, 0);
              }}
              answer={
                deciding
                  ? {
                      ready: left === 0,
                      onApprove: async () => {
                        if (await dispatch({ type: 'review', storyId: id, version, verdict: 'approve' })) show('decide');
                      },
                      onSuggest: () => {
                        setSuggesting(true);
                        show('decide');
                      },
                    }
                  : undefined
              }
            />
            <p className="note">
              You have seen {seen.length} of {Object.keys(story.endings).length} endings.
            </p>
          </div>
          <div hidden={!noting}>
            <Notes
              key={version}
              {...{ story, version, me, dispatch }}
              onBack={() => setNoting(false)}
              onDecide={() => {
                setNoting(false);
                show('decide');
              }}
            />
          </div>
        </section>

        <section className="col-read">
          <PathMap
            story={story}
            at={at}
            seen={seen}
            marked={open.map((c) => c.part)}
            onPick={(part) => document.getElementById(`part-${part}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          />
          {editing ? (
            <Editor
              story={story}
              onSave={async (changes) => {
                if (changes && !(await dispatch({ type: 'edit', storyId: id, version, changes }))) return;
                setEditing(false);
                scrollTo(0, 0);
              }}
            />
          ) : (
            <>
              {me.role === 'admin' && (
                <button className="outline wide" onClick={() => setEditing(true)}>
                  Edit the text
                </button>
              )}
              {partsOf(story).map((part) => (
                <Part key={part} {...{ part, story, state, me, comments, dispatch }} original={original} />
              ))}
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
          )}
        </section>

        <aside className="col-decide">
          <Decide {...{ original, story, state, me, dispatch, next, seen, left, suggesting, setSuggesting }} />
        </aside>
      </div>

      {!editing && (
        <StoryBar story={original} language="en">
          {tab === 'decide' ? (
            decided ? (
              <GoOn inBar next={next} language="en" />
            ) : (
              <button className="outline" onClick={() => show('play')}>
                Back to the story
              </button>
            )
          ) : (
            <button className="main" onClick={() => show('decide')}>
              {me.role === 'admin' ? 'Next step' : deciding ? 'Decide' : 'Approvals'}
            </button>
          )}
        </StoryBar>
      )}
    </main>
  );
}

interface PartProps {
  part: string;
  story: Problem;
  original: Problem;
  state: State;
  me: Person;
  comments: State['comments'];
  dispatch: Dispatch;
}

function Part({ part, story, original, state, me, comments, dispatch }: PartProps) {
  const [writing, setWriting] = useState(false);
  const version = versionOf(state, story.id);
  const before = version > 1 ? fieldsOf(textOf(state, original, version - 1), part) : null;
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
      <Comments {...{ state, me, dispatch }} comments={comments.filter((c) => c.part === part)} />
      {writing ? (
        <CommentForm
          id={`comment-${part}`}
          onCancel={() => setWriting(false)}
          onSend={async (text, must) => {
            if (await dispatch({ type: 'comment', storyId: story.id, part, text, must })) setWriting(false);
          }}
        />
      ) : (
        <button className="quiet" onClick={() => setWriting(true)}>
          <Icon name="plus" />
          Comment
        </button>
      )}
    </article>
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

/** The admin changes the text here. The limits are what fits on a phone in the app. */
function Editor({ story, onSave }: { story: Problem; onSave: (changes: { path: string[]; value: string }[] | null) => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const all = partsOf(story).flatMap((part) => fieldsOf(story, part));
  const now = (key: string, value: string) => (values[key] ?? value).trim();
  const changes = all
    .map((f) => ({ path: f.path, value: now(f.path.join(), f.value), old: f.value, max: f.max }))
    .filter((f) => f.value !== f.old);
  const wrong = changes.some((f) => !f.value || f.value.length > f.max);
  return (
    <form
      className="editor"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(changes.length ? changes.map(({ path, value }) => ({ path, value })) : null);
      }}
    >
      <p className="notice">Saving makes a new version. Its earlier approvals and recording no longer count.</p>
      {partsOf(story).map((part) => (
        <fieldset key={part}>
          <legend>{partName(part)}</legend>
          {fieldsOf(story, part).map((f) => {
            const key = f.path.join();
            const id = `edit-${f.path.join('-')}`;
            const length = now(key, f.value).length;
            return (
              <div key={key} data-wrong={length === 0 || length > f.max}>
                <label htmlFor={id}>{f.name}</label>
                <textarea
                  id={id}
                  rows={f.max > 100 ? 3 : 1}
                  value={values[key] ?? f.value}
                  aria-describedby={`${id}-n`}
                  onChange={(e) => setValues({ ...values, [key]: e.target.value.replace(/\n/g, ' ') })}
                />
                <span id={`${id}-n`} className="note">
                  {length === 0 ? 'This can’t be empty' : `${length} of ${f.max} letters${length > f.max ? '. Too long for the screen' : ''}`}
                </span>
              </div>
            );
          })}
        </fieldset>
      ))}
      <div className="row save">
        <button className="main" disabled={wrong || !changes.length}>
          Save new version
        </button>
        <button type="button" className="outline" onClick={() => onSave(null)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

const QUESTIONS = [
  'It suits this age group.',
  'Nobody could come to harm by following it.',
  'The advice is right, as far as my field goes.',
  'It is kind to every choice and shames nobody.',
];

interface DecideProps {
  original: Problem;
  story: Problem;
  state: State;
  me: Person;
  dispatch: Dispatch;
  next?: string;
  seen: string[];
  left: number;
  suggesting: boolean;
  setSuggesting: (on: boolean) => void;
}

function Decide({ original, story, state, me, dispatch, next, seen, left, suggesting, setSuggesting }: DecideProps) {
  const { id } = original;
  const recognition = useContext(Recognition);
  const version = versionOf(state, id);
  const status = statusOf(state, original);
  const latest = verdicts(state, id);
  const mine = latest.find((r) => r.by === me.id);
  const { given, needed, childExpertMissing, subjectExpertMissing } = approvals(state, original);
  const nameOf = (by: string) => state.people.find((p) => p.id === by)?.name;
  /** The reviewers who approved this text and agreed to be named. */
  const named = latest
    .filter((r) => r.verdict === 'approve')
    .flatMap((r) => state.people.filter((p) => p.id === r.by && recognition.choices(p).credit))
    .map((p) => `${p.name}, ${ROLE[p.role].toLowerCase()}`);
  return (
    <>
      <div className="panel">
        <h2>Approvals</h2>
        <p>
          {given} of {needed} for version {version}.
          {childExpertMissing && ' One has to come from a child psychologist.'}
          {subjectExpertMissing &&
            ` One has to come from a ${SUBJECT_ROLES[story.subject].map((r) => ROLE[r].toLowerCase()).join(' or ')}.`}
        </p>
        <ul className="plain">
          {latest.map((r) => (
            <li key={r.by}>
              <strong>{r.verdict === 'approve' ? 'Approved' : 'Changes asked'}</strong>
              <span className="note">
                {nameOf(r.by)}, {when(r.at)}
              </span>
            </li>
          ))}
        </ul>
        {named.length > 0 && <p className="note">Agreed to be named in the app: {named.join(' and ')}</p>}
      </div>

      {me.role === 'admin' ? (
        <AdminSteps {...{ original, state, dispatch, status }} />
      ) : !isExpert(me) ? (
        <div className="panel strong">
          <h2>Your part</h2>
          <p>You check the translations. The experts approve what the story says, but your comments on it are welcome.</p>
        </div>
      ) : state.authors[id] === me.id ? (
        <div className="panel strong">
          <h2>Your story</h2>
          <p>Other people review it. You can answer their comments, and the admin makes the changes.</p>
        </div>
      ) : !canReview(state, original, me) ? (
        <div className="panel strong">
          <h2>Outside your field</h2>
          <p>
            {ROLE[me.role]}s review the stories of their own field. You can comment on this one, and vote for it.
          </p>
        </div>
      ) : (
        <Verdict key={`${me.id}-${version}-${mine?.at}`} {...{ story, me, mine, dispatch, next, version, left, suggesting, setSuggesting }} />
      )}

      <Counted {...{ original, me, seen }} reviewed={Boolean(mine)} />
      <Votes
        {...{ original, me }}
        reviewed={Boolean(mine)}
        inOwnField={isExpert(me) && inField(me.role, original)}
        own={state.authors[id] === me.id}
      />

      {(status === 'listen' || status === 'ready') && (
        <Recording key={state.recordings[id].at} {...{ story, state, dispatch, status }} />
      )}

      <div className="panel">
        <h2>History</h2>
        <Comments {...{ state, me, dispatch }} comments={state.comments.filter((c) => c.storyId === id && c.part === 'story')} />
        <ul className="plain">
          {state.log
            .filter((e) => e.storyId === id)
            .reverse()
            .map((e, i) => (
              <li key={i}>
                {e.text}
                <span className="note">
                  {nameOf(e.by)}, {when(e.at)}
                </span>
              </li>
            ))}
        </ul>
        {!state.log.some((e) => e.storyId === id) && <p className="note">Nobody has reviewed this story yet.</p>}
      </div>
    </>
  );
}

interface VerdictProps {
  story: Problem;
  me: Person;
  version: number;
  mine?: State['reviews'][number];
  next?: string;
  dispatch: Dispatch;
  /** Endings this person has not seen yet. */
  left: number;
  suggesting: boolean;
  setSuggesting: (on: boolean) => void;
}

function Verdict({ story, me, version, mine, next, dispatch, left, suggesting, setSuggesting }: VerdictProps) {
  const ready = left === 0;
  const [again, setAgain] = useState(false);
  if (mine && !again)
    return (
      <div className="panel strong" role="status">
        <h2>{mine.verdict === 'approve' ? 'You approved this version' : 'You asked for changes'}</h2>
        <p>
          {mine.verdict === 'approve'
            ? 'If the text changes, it comes back to you.'
            : 'You will see it again when the text has changed.'}
        </p>
        <GoOn next={next} language="en" />
        <button className="outline" onClick={() => setAgain(true)}>
          Change my answer
        </button>
      </div>
    );
  return (
    <div className="panel strong">
      <h2>{suggesting ? 'Your suggestion' : 'Your review'}</h2>
      <p className="note">
        As {ROLE[me.role].toLowerCase()}, for version {version}
      </p>
      {suggesting ? (
        <Suggest {...{ story, version, dispatch }} onBack={() => setSuggesting(false)} />
      ) : (
        <div className="form">
          {ready ? (
            <>
              <p>By approving you say:</p>
              <ul className="promise">
                {QUESTIONS.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </>
          ) : (
            <p>You can answer once you have seen every ending. {left === 1 ? 'One is' : `${left} are`} left.</p>
          )}
          <button className="main" disabled={!ready} onClick={() => dispatch({ type: 'review', storyId: story.id, version, verdict: 'approve' })}>
            Approve as it is
          </button>
          <button className="outline" disabled={!ready} onClick={() => setSuggesting(true)}>
            Give a suggestion
          </button>
        </div>
      )}
    </div>
  );
}

function AdminSteps(props: {
  original: Problem;
  state: State;
  status: ReturnType<typeof statusOf>;
  dispatch: Dispatch;
}) {
  const { original, state, status, dispatch } = props;
  const [sure, setSure] = useState(false);
  const server = useContext(Server);
  const live = state.live[original.id];
  return (
    <div className="panel strong">
      <h2>Next step</h2>
      {status === 'review' && <p>Waiting for the reviewers. As admin you can edit, but you can’t approve for them.</p>}
      {status === 'changes' && <p>Read the comments and edit the text. The new version then goes back for review.</p>}
      {status === 'record' && (
        <>
          <p>The text is approved, so its recording can be made.</p>
          {server ? (
            <a className="main" href="#release">
              Go to release
            </a>
          ) : (
            <button className="main" onClick={() => dispatch({ type: 'record', storyIds: [original.id] })}>
              Make the recording
            </button>
          )}
        </>
      )}
      {status === 'listen' && <p>Someone has to listen to the recording before it can go out.</p>}
      {status === 'ready' && (
        <p>{live === versionOf(state, original.id) ? 'This version is in the app.' : 'Ready for release.'}</p>
      )}
      {live !== undefined && live !== versionOf(state, original.id) && (
        <p>The app keeps version {live} until this one is released.</p>
      )}
      {state.withdrawn[original.id] !== undefined && (
        <p>Version {state.withdrawn[original.id]} was taken out of the app. Only a changed and approved text can go back.</p>
      )}
      {live !== undefined &&
        (sure ? (
          <>
            <p>Players who don’t have it on their phone yet won’t get it, and the others lose it the next time they are online.</p>
            <button
              className="main"
              onClick={() => {
                dispatch({ type: 'withdraw', storyId: original.id });
                setSure(false);
              }}
            >
              Yes, take it out
            </button>
            <button className="outline" onClick={() => setSure(false)}>
              Keep it
            </button>
          </>
        ) : (
          <button className="quiet" onClick={() => setSure(true)}>
            Take it out of the app
          </button>
        ))}
    </div>
  );
}

/** Plays the files on the server. In the click-through version the voice of this device stands in for them. */
function Recording(props: { story: Problem; state: State; status: 'listen' | 'ready'; dispatch: Dispatch }) {
  const { story, state, status, dispatch } = props;
  const [playing, setPlaying] = useState<string | null>(null);
  const [heard, setHeard] = useState<string[]>([]);
  const run = useRef(0);
  const audio = useRef<HTMLAudioElement>(null);
  const server = useContext(Server);
  const clips = clipsOf(story);
  const recording = state.recordings[story.id];
  const stop = () => {
    run.current++;
    audio.current?.pause();
    window.speechSynthesis?.cancel();
    setPlaying(null);
  };
  useEffect(() => stop, []);
  const play = (ids: string[]) => {
    stop();
    const mine = run.current;
    const [id, ...rest] = ids;
    if (!id) return;
    const done = () => {
      if (run.current !== mine) return;
      setHeard((h) => (h.includes(id) ? h : [...h, id]));
      play(rest);
    };
    setPlaying(id);
    if (server) {
      const player = audio.current!;
      player.src = server.clipUrl(story.id, id, recording.at);
      player.onended = done;
      player.play().catch(() => run.current === mine && stop());
      return;
    }
    const speech = new SpeechSynthesisUtterance(clips.find((c) => c.id === id)!.text);
    speech.lang = 'en-IN';
    speech.onend = done;
    window.speechSynthesis?.speak(speech);
  };
  const left = server ? clips.length - heard.length : 0;
  return (
    <div className="panel">
      <h2>Recording</h2>
      {!server && <p className="note">Example: your device’s own voice stands in for the recording.</p>}
      <audio ref={audio} />
      <div className="row">
        <button className="outline" onClick={() => (playing ? stop() : play(clips.map((c) => c.id)))}>
          <Icon name={playing ? 'close' : 'speak'} />
          {playing ? 'Stop' : 'Play all'}
        </button>
      </div>
      <div className="clips">
        {clips.map(({ id }) => (
          <button key={id} aria-pressed={playing === id} onClick={() => (playing === id ? stop() : play([id]))}>
            {clipName(id)}
          </button>
        ))}
      </div>
      {status === 'listen' ? (
        <>
          <button
            className="main"
            disabled={left > 0}
            onClick={() => dispatch({ type: 'heard', storyId: story.id, recordedAt: recording.at })}
          >
            I listened to all of it, it’s good
          </button>
          {left > 0 && <p className="note">{left} parts to listen to first.</p>}
        </>
      ) : (
        <p>Accepted by {state.people.find((p) => p.id === recording.heardBy)?.name}.</p>
      )}
    </div>
  );
}
