import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { withTexts, type State } from './rules';
import { Server, type Tools } from './server';

/** Few enough for one address. */
const AT_ONCE = 40;

/** The state with the texts of these stories. The site starts without them, because all of them are long. */
export async function loadTexts(server: Tools, state: State, ids: string[]): Promise<State> {
  const missing = ids.filter((id) => !withTexts(state, server.loaded, [id]));
  for (let i = 0; i < missing.length; i += AT_ONCE)
    for (const [id, texts] of Object.entries(await server.texts(missing.slice(i, i + AT_ONCE)))) server.loaded.set(id, texts);
  const full = withTexts(state, server.loaded, ids);
  if (!full) throw new Error('A text did not arrive. Reload the page.');
  return full;
}

/** Shows a page once the texts of its story are here. */
export function WithTexts({ state, id, children }: { state: State; id: string; children: (state: State) => ReactNode }) {
  const server = useContext(Server);
  const [problem, setProblem] = useState('');
  const [, setLoads] = useState(0);
  const full = server ? withTexts(state, server.loaded, [id]) : state;
  /** While a new version is on its way, the page stays as it was. */
  const last = useRef<State>(null);
  if (full) last.current = full;
  const missing = !full;
  const load = () => {
    setProblem('');
    loadTexts(server!, state, [id]).then(
      () => setLoads((n) => n + 1),
      (e: Error) => setProblem(e.message),
    );
  };
  useEffect(() => {
    if (missing) load();
  }, [missing, state]);
  const alert = problem && (
    <main className="page">
      <p role="alert">{problem}</p>
      <button className="outline" onClick={load}>
        Try again
      </button>
    </main>
  );
  if (!last.current) return alert || <main className="page"><p role="status">Opening the story</p></main>;
  return (
    <>
      {alert}
      {children(last.current)}
    </>
  );
}
