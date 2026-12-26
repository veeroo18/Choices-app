import { useContext, useRef, useState, type ReactNode } from 'react';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import {
  canGoLive,
  lettersOf,
  LANGUAGE,
  sizeOf,
  TRANSLATED,
  translationStatus,
  translationsToSend,
  statusOf,
  textOf,
  toSend,
  type Settings,
  type State,
  type Status,
} from './rules';
import { Recordings } from './Recordings';
import { Server, type Dispatch } from './server';
import { STATUS, when } from './words';

/** What stops a story, in the order the work happens. */
const STEPS: { status: Status; now: string }[] = [
  { status: 'changes', now: 'You edit the text, then it goes back for review.' },
  { status: 'review', now: 'The reviewers play, read and approve.' },
  { status: 'record', now: 'You add the recordings.' },
  { status: 'listen', now: 'Someone listens to each recording.' },
  { status: 'ready', now: 'Nothing left to do.' },
];

interface Props {
  state: State;
  dispatch: Dispatch;
  /** Example buttons of the click-through version. */
  children?: ReactNode;
}

export function Release({ state, dispatch, children }: Props) {
  const server = useContext(Server);
  const [sure, setSure] = useState(false);
  const by = (status: Status) => state.stories.filter((s) => statusOf(state, s) === status);
  const going = toSend(state);
  const translated = translationsToSend(state);
  const possible = going.length + translated.length > 0;
  const isNew = (id: string) => !(id in state.live) && !(id in state.withdrawn);
  /** The first month that has not gone out yet. */
  const month = state.months.findIndex((ids) => ids.some(isNew));
  const newStories = state.stories.filter((s) => state.months[month]?.includes(s.id) && isNew(s.id));
  const open = newStories.filter((s) => !canGoLive(state, s)).length;
  const goesOut = going.some((s) => newStories.includes(s));
  const approved = by('record');
  const letters = server ? 0 : approved.reduce((sum, s) => sum + lettersOf(textOf(state, s)), 0);
  const last = state.releases.at(-1);
  const { settings } = state;
  const set = (change: Partial<Settings>) => dispatch({ type: 'settings', settings: { ...settings, ...change } });

  return (
    <main className="page">
      <h1>Release</h1>
      <p className="lead">
        {month < 0 && !possible && last
          ? `The app has everything that is ready. Last release: ${when(last.at)}.`
          : possible
            ? `${sizeOf(going.length, translated.length)} ready to go to the app.`
            : `${open} of ${newStories.length} stories still need work before month ${month + 1} can go out.`}
      </p>

      <ol className="flow">
        {STEPS.map(({ status, now }) => {
          const list = by(status);
          return (
            <li key={status} data-status={status}>
              <b>{list.length}</b>
              <div>
                <h2>{STATUS[status]}</h2>
                {status !== 'ready' && <p>{now}</p>}
                {list.length > 0 && (
                  <details>
                    <summary>Show {list.length === 1 ? 'the story' : 'the stories'}</summary>
                    <ul>
                      {list.map((s) => (
                        <li key={s.id}>
                          <a href={`#story-${s.id}`}>{typeset(textOf(state, s).title)}</a>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {status === 'record' && list.length > 0 && !server && (
                  <>
                    <p>
                      {letters.toLocaleString('en-IN')} letters to read. Free with a voice model on our own computer.
                    </p>
                    <button className="main" onClick={() => dispatch({ type: 'record', storyIds: list.map((s) => s.id) })}>
                      Make {list.length === 1 ? 'the recording' : `${list.length} recordings`}
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {server && <Recordings state={state} dispatch={dispatch} list={approved} />}

      <div className="panel strong signoff">
        <h2>{month >= 0 && (goesOut || !possible) ? `Sign off month ${month + 1}` : 'Release changes'}</h2>
        {sure && possible ? (
          <>
            <p>
              {sizeOf(going.length, translated.length)} for the app. Players who are online get this the next time
              they start it.
            </p>
            <div className="row">
              <button
                className="main"
                onClick={() => {
                  dispatch({ type: 'release' });
                  setSure(false);
                }}
              >
                Yes, release
              </button>
              <button className="outline" onClick={() => setSure(false)}>
                Not yet
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              {month >= 0
                ? `This opens when all stories of month ${month + 1} are ready. Your sign-off is the last step, and it goes in the record.`
                : 'A story that was changed after the release goes out once it is approved again. Until then, the app keeps the approved version.'}
            </p>
            <button className="main" disabled={!possible} onClick={() => setSure(true)}>
              Sign off and release
              <Icon name="right" />
            </button>
          </>
        )}
      </div>

      <section className="settings">
        <h2>Translations</h2>
        <ul className="plain">
          {TRANSLATED.map((l) => {
            const count = (...wanted: string[]) =>
              state.stories.filter((s) => wanted.includes(translationStatus(state, l, s.id))).length;
            return (
              <li key={l}>
                <a href={`#language-${l}`}>{LANGUAGE[l]}</a>
                <span className="note">
                  {count('ready')} approved, {count('review', 'changes', 'old')} to check, {count('missing')} not translated
                </span>
              </li>
            );
          })}
        </ul>
        <p className="note">They never hold a month up. An approved one goes out with your next release.</p>
      </section>

      <section className="settings">
        <h2>Approval rules</h2>
        <label htmlFor="under18">Approvals for stories under 18</label>
        <select id="under18" value={settings.under18} onChange={(e) => set({ under18: Number(e.target.value) })}>
          <option value={1}>1, a child psychologist</option>
          <option value={2}>2, one of them a child psychologist</option>
        </select>
        <label htmlFor="adults">Approvals for adult stories</label>
        <select id="adults" value={settings.adults} onChange={(e) => set({ adults: Number(e.target.value) })}>
          <option value={1}>1</option>
          <option value={2}>2</option>
        </select>
        <label className="tick">
          <input
            id="wait"
            type="checkbox"
            checked={settings.waitForAudio}
            onChange={(e) => set({ waitForAudio: e.target.checked })}
          />
          Wait for the recordings. Without them, the phone’s own voice reads the stories.
        </label>
      </section>

      {server && <AddMonth dispatch={dispatch} month={state.months.length + 1} />}

      {children}
    </main>
  );
}

/** New stories come as one file, in the same form as the files in `src/content/problems`. */
function AddMonth({ dispatch, month }: { dispatch: Dispatch; month: number }) {
  const [problem, setProblem] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const add = async (file: File) => {
    setProblem('');
    try {
      await dispatch({ type: 'addStories', stories: JSON.parse(await file.text()) });
    } catch {
      setProblem('That file is not a list of stories.');
    }
    input.current!.value = '';
  };
  return (
    <section className="settings">
      <h2>Add the stories of month {month}</h2>
      <label htmlFor="stories-file">Story file (.json)</label>
      <input
        id="stories-file"
        ref={input}
        type="file"
        accept=".json,application/json"
        onChange={(e) => e.target.files?.[0] && add(e.target.files[0])}
      />
      <p className="note">
        The site checks the ids, the lengths and every path. The new stories then wait for review, and nothing reaches
        the app before your sign-off.
      </p>
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}
