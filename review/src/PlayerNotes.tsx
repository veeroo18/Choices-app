import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { KINDS } from '../../src/sharing/feedback';
import { LANGUAGE, type Person } from './rules';
import { server, type PlayerNote } from './server';
import { AGE, day, KIND } from './words';

interface Tools {
  /** The newest first. */
  notes: PlayerNote[];
  problem: string;
  markRead: (story: string) => void;
  remove: (id: number) => void;
}

/** What players sent from the app. It is not in the record, so it comes to the pages on its own way. */
export const PlayerNotes = createContext<Tools>({ notes: [], problem: '', markRead: () => {}, remove: () => {} });

/** The number of notes that this person has not read, by story. */
export function useUnread(): Record<string, number> {
  const { notes } = useContext(PlayerNotes);
  return useMemo(() => {
    const unread: Record<string, number> = {};
    for (const n of notes) if (n.unread) unread[n.story] = (unread[n.story] ?? 0) + 1;
    return unread;
  }, [notes]);
}

/** For the real site. It looks again whenever someone comes back to the page. */
export function PlayerNotesFromServer({ children }: { children: ReactNode }) {
  const [notes, setNotes] = useState<PlayerNote[]>([]);
  const [problem, setProblem] = useState('');
  const load = useCallback(
    () =>
      server.playerNotes().then(
        (found) => {
          setNotes(found);
          setProblem('');
        },
        (e: Error) => setProblem(e.message),
      ),
    [],
  );
  useEffect(() => {
    void load();
    const onFocus = () => document.visibilityState === 'visible' && void load();
    addEventListener('visibilitychange', onFocus);
    return () => removeEventListener('visibilitychange', onFocus);
  }, [load]);
  const change = (request: Promise<unknown>) => void request.then(load, (e: Error) => setProblem(e.message));
  const tools: Tools = {
    notes,
    problem,
    markRead: (story) => change(server.readPlayerNotes(story, Math.max(...notes.filter((n) => n.story === story).map((n) => n.id)))),
    remove: (id) => change(server.deletePlayerNote(id)),
  };
  return <PlayerNotes value={tools}>{children}</PlayerNotes>;
}

/** Red, with a number and a word, beside the dot that says if the story is approved. */
export const NewBadge = ({ n }: { n: number }) => (
  <span className="new-badge">
    {n} new<span className="hidden-text"> from players</span>
  </span>
);

const FIRST = 5;

export function PlayerNotesPanel({ story, me }: { story: string; me: Person }) {
  const { notes, problem, markRead, remove } = useContext(PlayerNotes);
  const mine = notes.filter((n) => n.story === story);
  const unread = mine.filter((n) => n.unread).length;
  const [open, setOpen] = useState<boolean>();
  const [all, setAll] = useState(false);
  const [deleting, setDeleting] = useState<number>();
  if (!mine.length) return problem ? <p role="alert">Player feedback: {problem}</p> : null;
  const shown = all ? mine : mine.slice(0, Math.max(FIRST, unread));
  return (
    <details
      className="player-notes"
      open={open ?? unread > 0}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <h2>Feedback from players</h2>
        {unread > 0 && <NewBadge n={unread} />}
      </summary>
      {problem && <p role="alert">{problem}</p>}
      <dl>
        {KINDS.map((k) => (
          <div key={k}>
            <dt>{KIND[k]}</dt>
            <dd>{mine.filter((n) => n.kinds.includes(k)).length}</dd>
          </div>
        ))}
      </dl>
      <ul>
        {shown.map((n) => (
          <li key={n.id}>
            <p>
              {n.unread && <span className="new-badge">New</span>}
              {n.kinds.length > 0 && <strong>{n.kinds.map((k) => KIND[k]).join(', ')}</strong>}
            </p>
            {n.note && <p>{n.note}</p>}
            <p className="note">
              {AGE[n.age]}, {n.language === 'en' ? 'English' : LANGUAGE[n.language]}, {day(n.day)}, version {n.version}
            </p>
            {me.role === 'admin' &&
              (deleting === n.id ? (
                <div className="row">
                  <button className="quiet" onClick={() => remove(n.id)}>
                    Yes, delete it for everyone
                  </button>
                  <button className="quiet" onClick={() => setDeleting(undefined)}>
                    Keep it
                  </button>
                </div>
              ) : (
                <button className="quiet" onClick={() => setDeleting(n.id)}>
                  Delete
                </button>
              ))}
          </li>
        ))}
      </ul>
      <div className="row">
        {unread > 0 && (
          <button
            className="main"
            onClick={() => {
              setOpen(true);
              markRead(story);
            }}
          >
            Mark as read
          </button>
        )}
        {mine.length > shown.length && (
          <button className="outline" onClick={() => setAll(true)}>
            Show all {mine.length}
          </button>
        )}
      </div>
      <p className="note">
        Anonymous, from adults only. The app sends nothing from players under 18. “Mark as read” counts for you, not for the others.
      </p>
    </details>
  );
}
