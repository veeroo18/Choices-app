import { useContext, useEffect, useState } from 'react';
import { inApp, newerInApp, type Newer } from './newer';
import { sizeOf, type State } from './rules';
import { Server, type Dispatch } from './server';
import { loadTexts } from './Texts';

/** Shown to the admin when the app has newer texts than this site. One button sends them all to the reviewers. */
export function NewerTexts({ state, dispatch }: { state: State; dispatch: Dispatch }) {
  const server = useContext(Server);
  const [newer, setNewer] = useState<Newer | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const busy = sent !== null;

  useEffect(() => {
    if (!server || busy) return;
    let current = true;
    loadTexts(server, state, inApp(state)).then(
      (full) => current && setNewer(newerInApp(full)),
      (e: Error) => current && setProblem(e.message),
    );
    return () => {
      current = false;
    };
  }, [server, state, busy]);

  if (problem)
    return (
      <p role="alert">
        The texts in the app could not be compared. {problem}
      </p>
    );
  if (!newer || !(newer.steps.length || newer.changedHere.length)) return null;

  const send = async () => {
    for (const [i, step] of newer.steps.entries()) {
      setSent(i);
      // What did not arrive is still offered afterwards, and the page says what went wrong.
      if (!(await dispatch(step))) break;
    }
    setNewer(null);
    setSent(null);
  };

  return (
    <section className="panel strong signoff">
      <h2>The app has newer texts</h2>
      {newer.steps.length > 0 && (
        <>
          <p>{sizeOf(newer.stories, newer.translations)} changed in the app. Send the new texts to the reviewers?</p>
          <p className="note">Approvals of the old texts stop counting. The old texts stay in the history.</p>
          <button className="main" disabled={busy} onClick={send}>
            {busy ? `Sending ${sent + 1} of ${newer.steps.length}` : 'Send to review'}
          </button>
        </>
      )}
      {newer.changedHere.length > 0 && (
        <p className="note">Changed on this site too, so left as they are: {newer.changedHere.join(', ')}.</p>
      )}
    </section>
  );
}
