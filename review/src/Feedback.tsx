import { useState } from 'react';
import { typeset } from '../../src/content/typography';
import { APP_QUESTIONS, textOf, type AppAnswers, type NoteKind, type Person, type State } from './rules';
import type { Dispatch } from './server';
import { Comments } from './StoryPage';
import { APP_QUESTION, NOTE, partName, when } from './words';

const APP = 'https://choices.webio.in';

/** One place for what people think: of the app as a whole, and of every story. */
export function Feedback({ state, me, dispatch }: { state: State; me: Person; dispatch: Dispatch }) {
  return (
    <main className="page">
      <h1>Feedback</h1>
      <p className="lead">About the app as a whole, and everything that was written about the stories.</p>
      <div className="feedback">
        <AppForm dispatch={dispatch} />
        {state.feedback.length > 0 && (
          <section>
            <h2>What people said about the app</h2>
            {[...state.feedback].reverse().map((f) => (
              <article className="answers" key={f.at + f.by}>
                <dl>
                  {APP_QUESTIONS.filter((q) => f.answers[q]).map((q) => (
                    <div key={q}>
                      <dt>{APP_QUESTION[q]}</dt>
                      <dd>{f.answers[q]}</dd>
                    </div>
                  ))}
                </dl>
                <p className="note">
                  {state.people.find((p) => p.id === f.by)?.name}, {when(f.at)}
                </p>
              </article>
            ))}
          </section>
        )}
        <StoryNotes {...{ state, me, dispatch }} />
      </div>
    </main>
  );
}

function AppForm({ dispatch }: { dispatch: Dispatch }) {
  const [answers, setAnswers] = useState<AppAnswers>({});
  const [saved, setSaved] = useState(false);
  const filled = Object.fromEntries(
    APP_QUESTIONS.map((q) => [q, answers[q]?.trim()]).filter(([, text]) => text),
  ) as AppAnswers;
  return (
    <section>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!Object.keys(filled).length || !(await dispatch({ type: 'feedback', answers: filled }))) return;
          setAnswers({});
          setSaved(true);
        }}
      >
        <h2>Your view of the app</h2>
        <p>
          The app gives each player short stories to decide in, so that they practise thinking before they choose.{' '}
          <a href={APP} target="_blank" rel="noreferrer">
            Try the app
          </a>{' '}
          first. Then answer what you like, and leave the rest empty. Everyone on this site can read it.
        </p>
        {APP_QUESTIONS.map((q) => (
          <div className="form" key={q}>
            <label htmlFor={`app-${q}`}>{APP_QUESTION[q]}</label>
            <textarea
              id={`app-${q}`}
              rows={3}
              maxLength={5000}
              value={answers[q] ?? ''}
              onChange={(e) => {
                setAnswers({ ...answers, [q]: e.target.value });
                setSaved(false);
              }}
            />
          </div>
        ))}
        <button className="main" disabled={!Object.keys(filled).length}>
          Send my feedback
        </button>
        {saved && <p role="status">Thank you. Your feedback is saved below.</p>}
      </form>
    </section>
  );
}

function StoryNotes({ state, me, dispatch }: { state: State; me: Person; dispatch: Dispatch }) {
  const [kind, setKind] = useState<NoteKind | 'all'>('all');
  const [solved, setSolved] = useState(false);
  const shown = state.comments.filter(
    (c) => Boolean(c.done) === solved && (kind === 'all' || (c.kind ?? (c.must ? 'correction' : 'suggestion')) === kind),
  );
  const stories = state.stories.filter((s) => shown.some((c) => c.storyId === s.id));
  return (
    <section>
      <h2>Notes on the stories</h2>
      <div className="filters">
        <label htmlFor="note-kind">Show</label>
        <select id="note-kind" value={kind} onChange={(e) => setKind(e.target.value as NoteKind | 'all')}>
          <option value="all">All notes</option>
          {(Object.keys(NOTE) as NoteKind[]).map((k) => (
            <option key={k} value={k}>
              {NOTE[k]}s
            </option>
          ))}
        </select>
        <label htmlFor="note-solved">That are</label>
        <select id="note-solved" value={String(solved)} onChange={(e) => setSolved(e.target.value === 'true')}>
          <option value="false">Open</option>
          <option value="true">Solved</option>
        </select>
      </div>
      {!stories.length && <p>No notes here yet. A place for them opens at the end of every story.</p>}
      {stories.map((s) => (
        <article className="answers" key={s.id}>
          <h3>
            <a href={`#story-${s.id}`}>{typeset(textOf(state, s).title)}</a>
          </h3>
          {shown
            .filter((c) => c.storyId === s.id)
            .map((c) => (
              <div key={c.id}>
                <p className="where">{partName(c.part)}</p>
                <Comments comments={[c]} {...{ state, me, dispatch }} />
              </div>
            ))}
        </article>
      ))}
    </section>
  );
}
