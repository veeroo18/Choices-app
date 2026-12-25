import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Join, LogIn } from './Login';
import { Pages, useRoute } from './Pages';
import { EMPTY, replay, type Event } from './rules';
import { Refused, server, Server, type Dispatch } from './server';

const SEEN = 'story-review-seen';

function loadSeen(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

/** The real site. The server keeps the steps, and this page works out the same state from them. */
export function Site() {
  const route = useRoute();
  /** Undefined until the server has said who is logged in, null when nobody is. */
  const [meId, setMeId] = useState<string | null>();
  const [problem, setProblem] = useState('');
  useEffect(() => {
    server.me().then(({ me }) => setMeId(me), (e: Error) => setProblem(e.message));
  }, []);

  if (route.startsWith('join-'))
    return (
      <Join
        key={route}
        token={route.slice(5)}
        onDone={(me) => {
          setMeId(me);
          location.hash = 'stories';
        }}
      />
    );
  if (meId) return <LoggedIn key={meId} meId={meId} onOut={() => setMeId(null)} />;
  if (meId === null) return <LogIn onDone={setMeId} />;
  return <main className="page">{problem ? <p role="alert">{problem}</p> : <p role="status">Opening</p>}</main>;
}

function LoggedIn({ meId, onOut }: { meId: string; onOut: () => void }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [problem, setProblem] = useState<Error | null>(null);
  const [seen, setSeenState] = useState(loadSeen);
  const state = useMemo(() => replay(EMPTY, events), [events]);
  const me = state.people.find((p) => p.id === meId);
  const last = useRef(0);
  const busy = useRef(false);

  /** Two answers can overlap, so steps that are already here are left out. */
  const add = useCallback((more: Event[]) => {
    const fresh = more.filter((e) => e.id > last.current);
    if (!fresh.length) return;
    last.current = fresh[fresh.length - 1].id;
    setEvents((old) => [...old, ...fresh]);
  }, []);
  const refresh = useCallback(async () => {
    try {
      add(await server.events(last.current));
    } catch (e) {
      setProblem(e as Error);
    }
  }, [add]);

  useEffect(() => {
    refresh();
    const onFocus = () => document.visibilityState === 'visible' && refresh();
    addEventListener('visibilitychange', onFocus);
    return () => removeEventListener('visibilitychange', onFocus);
  }, [refresh]);

  const dispatch: Dispatch = async (action) => {
    if (busy.current) return false;
    busy.current = true;
    try {
      add(await server.act(action, last.current));
      setProblem(null);
      return true;
    } catch (e) {
      setProblem(e as Error);
      if ((e as Refused).status === 409) await server.events(last.current).then(add, () => {});
      return false;
    } finally {
      busy.current = false;
    }
  };
  const tools = useMemo(() => ({ ...server, refresh }), [refresh]);

  const alert = problem && (
    <div className="problem" role="alert">
      <p>
        {(problem as Refused).status === 401 ? (
          <>
            You are logged out, so this was not saved.{' '}
            <a href="/" target="_blank" rel="noreferrer">
              Log in in a new tab
            </a>
            , then come back and try again.
          </>
        ) : (
          problem.message
        )}
      </p>
      <button className="quiet" onClick={() => setProblem(null)}>
        Close
      </button>
    </div>
  );
  if (!me) return <main className="page">{alert || <p role="status">Opening the stories</p>}</main>;
  return (
    <Server.Provider value={tools}>
      <Pages
        {...{ state, me, dispatch, seen }}
        setSeen={(next) => {
          setSeenState(next);
          try {
            localStorage.setItem(SEEN, JSON.stringify(next));
          } catch {
            // Storage can be blocked. The marks of seen endings are then gone after a reload.
          }
        }}
        account={
          <button onClick={() => server.logOut().then(onOut, setProblem)}>Log out</button>
        }
      />
      {alert}
    </Server.Provider>
  );
}
