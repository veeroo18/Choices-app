import { useState } from 'react';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import {
  canGoLive,
  canRelease,
  lettersOf,
  statusOf,
  textOf,
  toSend,
  type Action,
  type Person,
  type Settings,
  type State,
  type Status,
} from './rules';
import { finishReviews, hearAll, STORIES } from './sample';
import { STATUS, when } from './words';

/** What stops a story, in the order the work happens. */
const STEPS: { status: Status; now: string }[] = [
  { status: 'changes', now: 'You edit the text, then it goes back for review.' },
  { status: 'review', now: 'The reviewers play, read and approve.' },
  { status: 'record', now: 'You start the recordings.' },
  { status: 'listen', now: 'Someone listens to each recording.' },
  { status: 'ready', now: 'Nothing left to do.' },
];

export function Release({ state, me, dispatch }: { state: State; me: Person; dispatch: (action: Action) => void }) {
  const [sure, setSure] = useState(false);
  const by = (status: Status) => STORIES.filter((s) => statusOf(state, s) === status);
  const going = toSend(state, STORIES);
  const open = STORIES.filter((s) => !canGoLive(state, s)).length;
  const first = state.releases.length === 0;
  const possible = canRelease(state, STORIES);
  const approved = by('record');
  const letters = approved.reduce((sum, s) => sum + lettersOf(textOf(state, s)), 0);
  const last = state.releases.at(-1);
  const { settings } = state;
  const set = (change: Partial<Settings>) => dispatch({ type: 'settings', settings: { ...settings, ...change } });

  return (
    <main className="page">
      <h1>Release</h1>
      <p className="lead">
        {last && !going.length
          ? `The app has everything that is ready. Last release: ${when(last.at)}.`
          : possible
            ? `${going.length} ${going.length === 1 ? 'story is' : 'stories are'} ready to go to the app.`
            : `${open} of ${STORIES.length} stories still need work before the ${first ? 'month' : 'next version'} can go out.`}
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
                {status === 'record' && list.length > 0 && (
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

      <div className="panel strong signoff">
        <h2>{first ? 'Sign off the month' : 'Release corrected stories'}</h2>
        {sure && possible ? (
          <>
            <p>
              {going.length} {going.length === 1 ? 'story goes' : 'stories go'} to the app. Players get{' '}
              {going.length === 1 ? 'it' : 'them'} the next time they are online.
            </p>
            <div className="row">
              <button
                className="main"
                onClick={() => {
                  dispatch({ type: 'release', stories: STORIES });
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
              {first
                ? 'This opens when all 48 stories are ready. Your sign-off is the last step, and it goes in the record.'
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

      <section className="settings">
        <h2>Example shortcuts</h2>
        <p>Only in this click-through version, so that you can try the release without reviewing 48 stories.</p>
        <div className="row">
          <button className="outline" onClick={() => dispatch({ type: 'replace', state: finishReviews(state) })}>
            Finish all reviews
          </button>
          <button
            className="outline"
            disabled={!by('listen').length}
            onClick={() => dispatch({ type: 'replace', state: hearAll(state) })}
          >
            Accept all recordings
          </button>
        </div>
      </section>
      {me.role !== 'admin' && <p>Only the admin can release.</p>}
    </main>
  );
}
