import { useContext, useEffect, useState } from 'react';
import type { Problem } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { Notes } from './Notes';
import { AddComment, Comments, Facts, Part } from './Part';
import { PathMap } from './PathMap';
import { Player } from './Player';
import { PlayerNotesPanel } from './PlayerNotes';
import { Recording } from './Recording';
import { Review } from './Review';
import {
  canReview,
  fieldsOf,
  inField,
  isExpert,
  partsOf,
  statusOf,
  textOf,
  versionOf,
  type Person,
  type State,
} from './rules';
import { Approvals, History } from './Said';
import { Server, type Dispatch } from './server';
import { StatusChip } from './StatusChip';
import { StoryBar, StoryTop, useTitleFocus } from './StoryBar';
import { Votes } from './Votes';
import { partName, ROLE } from './words';

interface Props {
  original: Problem;
  state: State;
  me: Person;
  seen: string[];
  onSeen: (endings: string[]) => void;
  dispatch: Dispatch;
  /** The id of the next story that waits for this person. */
  next?: string;
}

const TABS = { play: 'Play', read: 'Read every path', decide: 'Decide' };

/** Reviewers of this story get a page with two steps. The admin and people from other fields get all of it. */
export function StoryPage({ original, state, me, seen, onSeen, dispatch, next }: Props) {
  const { id } = original;
  const story = textOf(state, original);
  const version = versionOf(state, id);
  const [tab, setTab] = useState<keyof typeof TABS>('play');
  const [at, setAt] = useState('opening');
  const [editing, setEditing] = useState(false);
  const [noting, setNoting] = useState(false);
  const title = useTitleFocus();
  const comments = state.comments.filter((c) => c.storyId === id);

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

  const show = (part: keyof typeof TABS) => {
    setTab(part);
    scrollTo(0, 0);
  };

  if (canReview(state, original, me))
    return <Review key={id} {...{ original, story, state, me, seen, onSeen, dispatch, next }} />;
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
              onSeen={(ending) => onSeen([ending])}
              onAt={setAt}
              next={{
                label: 'Write a note',
                go: () => {
                  setNoting(true);
                  scrollTo(0, 0);
                },
              }}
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
                <Part key={part} {...{ part, story, state, original }}>
                  <Comments {...{ state, me, dispatch }} comments={comments.filter((c) => c.part === part)} />
                  <AddComment story={id} part={part} dispatch={dispatch} />
                </Part>
              ))}
              <Facts story={story} />
            </>
          )}
        </section>

        <aside className="col-decide">
          <Decide {...{ original, story, state, me, dispatch }} />
        </aside>
      </div>

      {!editing && (
        <StoryBar story={original} language="en">
          {tab === 'decide' ? (
            <button className="outline" onClick={() => show('play')}>
              Back to the story
            </button>
          ) : (
            <button className="main" onClick={() => show('decide')}>
              {me.role === 'admin' ? 'Next step' : 'Approvals'}
            </button>
          )}
        </StoryBar>
      )}
    </main>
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

interface DecideProps {
  original: Problem;
  story: Problem;
  state: State;
  me: Person;
  dispatch: Dispatch;
}

/** For everyone but the reviewers of this story, who have a page of their own in `Review.tsx`. */
function Decide({ original, story, state, me, dispatch }: DecideProps) {
  const { id } = original;
  const status = statusOf(state, original);
  return (
    <>
      <Approvals {...{ original, state }} />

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
      ) : (
        <div className="panel strong">
          <h2>Outside your field</h2>
          <p>
            {ROLE[me.role]}s review the stories of their own field. You can comment on this one, and vote for it.
          </p>
        </div>
      )}

      <Votes {...{ original, me }} reviewed={false} inOwnField={isExpert(me) && inField(me.role, original)} own={state.authors[id] === me.id} />

      {(status === 'listen' || status === 'ready') && (
        <Recording key={state.recordings[id].at} {...{ story, state, dispatch, status }} />
      )}

      <History {...{ original, state, me, dispatch }} />
    </>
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
