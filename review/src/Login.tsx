import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { renderSVG } from 'uqr';
import { ModeSetting } from './Mode';
import { Refused, server, type Invited } from './server';
import { ROLE } from './words';

/** Keeps the message and the waiting state of a form that talks to the server. */
function useSend() {
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const send = (work: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      await work();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setBusy(false);
  };
  return { problem, busy, send };
}

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <main className="page login">
        <p className="name">Story review</p>
        <h1>{title}</h1>
        {children}
      </main>
      <footer className="page login">
        <ModeSetting />
      </footer>
    </>
  );
}

const CodeField = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <>
    <label htmlFor="code">6-digit code from your authenticator app</label>
    <input
      id="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={7}
      required
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  </>
);

export function LogIn({ onDone }: { onDone: (me: string) => void }) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const { problem, busy, send } = useSend();
  const submit = send(async () => {
    try {
      onDone((await server.logIn(login, password, code)).me);
    } catch (e) {
      if ((e as Refused).status !== 401) throw e;
      setNeedsCode(true);
    }
  });
  return (
    <Frame title="Log in">
      <form className="form" onSubmit={submit}>
        <label htmlFor="login">Login name</label>
        <input id="login" autoComplete="username" autoCapitalize="none" required value={login} onChange={(e) => setLogin(e.target.value)} />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {needsCode && <CodeField value={code} onChange={setCode} />}
        {problem && <p role="alert">{problem}</p>}
        <button className="main" disabled={busy}>
          Log in
        </button>
        <p className="note">Forgot your password? Ask the admin for a new login link.</p>
      </form>
    </Frame>
  );
}

export function Join({ token, onDone }: { token: string; onDone: (me: string) => void }) {
  const [invited, setInvited] = useState<Invited | null>(null);
  const [failed, setFailed] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const { problem, busy, send } = useSend();
  useEffect(() => {
    server.look(token).then(setInvited, (e: Error) => setFailed(e.message));
  }, [token]);
  if (!invited)
    return (
      <Frame title="Your login">{failed ? <p role="alert">{failed}</p> : <p role="status">Checking the link</p>}</Frame>
    );
  const app = invited.key && `otpauth://totp/Story%20review?secret=${invited.key}&issuer=Story%20review`;
  return (
    <Frame title={`Welcome, ${invited.name}`}>
      <p className="lead">
        Choose your own login. You are the {ROLE[invited.role].toLowerCase()} here. This link works once.
      </p>
      <form className="form" onSubmit={send(async () => onDone((await server.join(token, login, password, code)).me))}>
        <label htmlFor="login">Login name</label>
        <input id="login" autoComplete="username" autoCapitalize="none" required minLength={3} value={login} onChange={(e) => setLogin(e.target.value)} />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          aria-describedby="password-note"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p id="password-note" className="note">
          12 letters or more. Let your phone or browser make one and remember it.
        </p>
        {app && (
          <fieldset className="panel">
            <legend>Second step</legend>
            <p>
              Your login can change stories and release them, so it also needs a code from an authenticator app, such as
              Google Authenticator or Microsoft Authenticator.
            </p>
            <a className="outline" href={app}>
              Open the app on this phone
            </a>
            <p>Or scan this with your phone:</p>
            <div className="qr" role="img" aria-label="Code to scan" dangerouslySetInnerHTML={{ __html: renderSVG(app) }} />
            <details>
              <summary>Type the key instead</summary>
              <code>{invited.key!.replace(/(.{4})/g, '$1 ')}</code>
            </details>
            <CodeField value={code} onChange={setCode} />
          </fieldset>
        )}
        {problem && <p role="alert">{problem}</p>}
        <button className="main" disabled={busy}>
          Save and log in
        </button>
      </form>
    </Frame>
  );
}
