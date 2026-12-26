import { useContext, useEffect, useState } from 'react';
import { typeset } from '../../src/content/typography';
import { LANGUAGE, textOf, type State } from './rules';
import { Server, type AppSettings, type Report, type Service } from './server';
import { AGE, when } from './words';

type Company = 'google' | 'meta';

const COMPANIES: Record<Company, { name: string; id: string; example: string; find: RegExp; note: string; wrong: string }> = {
  google: {
    name: 'Google Analytics',
    id: 'Measurement ID, or the whole code',
    example: 'G-XXXXXXXXXX',
    find: /\bG-[A-Z0-9]{4,20}\b/,
    note: 'Adults are asked once, with Yes and No side by side. It loads only after a yes. Google’s advertising features stay off.',
    wrong: 'There is no measurement ID in this. It starts with G- and is in Google Analytics under Admin, Data streams.',
  },
  meta: {
    name: 'Meta Pixel',
    id: 'Pixel ID, or the whole code',
    example: '1234567890123456',
    find: /\b\d{10,20}\b/,
    note: 'Best left off until you run ads on Facebook or Instagram. It tells Meta who uses the app. Adults are asked first, as with Google.',
    wrong: 'There is no pixel ID in this. It is a number of about 16 digits, in Meta Events Manager.',
  },
};

/** Settings for what the app measures, and the totals that came in. Only the admin gets here. */
export function Analytics({ state }: { state: State }) {
  const server = useContext(Server)!;
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<Report>();
  const [problem, setProblem] = useState('');
  useEffect(() => {
    let current = true;
    server.report(days).then(
      (r) => {
        if (!current) return;
        setReport(r);
        setProblem('');
      },
      (e: Error) => current && setProblem(e.message),
    );
    return () => {
      current = false;
    };
  }, [server, days]);

  return (
    <main className="page">
      <h1>Analytics</h1>
      <p className="lead">What the app measures, and what came in. For players under 18, the app sends nothing.</p>
      {problem && <p role="alert">{problem}</p>}
      {report ? (
        <>
          <Totals {...{ report, state, days, setDays }} />
          <SettingsForm saved={report.settings} />
        </>
      ) : (
        !problem && <p role="status">Opening</p>
      )}
    </main>
  );
}

const languageName = (l: string) => (l === 'mr' || l === 'hi' ? LANGUAGE[l] : 'English');
const sum = (rows: { n: number }[]) => rows.reduce((total, row) => total + row.n, 0);
const percent = (part: number, whole: number) => (whole ? `${Math.round((100 * part) / whole)}%` : '–');

/** Where people were when they went no further, by the step that they did not make. */
const STOPS: [string, string, string][] = [
  ['start', '1', 'Before the first swipe'],
  ['1', '2', 'After swipe 1'],
  ['2', '3', 'After swipe 2'],
  ['3', '4', 'After swipe 3'],
  ['4', 'end', 'At the pause, before the last swipe'],
];

function Totals({ report, state, days, setDays }: { report: Report; state: State; days: number; setDays: (days: number) => void }) {
  const { visits, steps, faults, players } = report;
  const at = (step: string, rows = steps) => sum(rows.filter((s) => s.step === step));
  const stories = [...new Set(steps.map((s) => s.story))]
    .map((id) => {
      const rows = steps.filter((s) => s.story === id);
      return { id, started: at('start', rows), finished: at('end', rows) };
    })
    .sort((a, b) => b.started - a.started);
  const title = (id: string) => {
    const story = state.stories.find((s) => s.id === id);
    return story ? typeset(textOf(state, story).title) : id;
  };
  const by = (key: 'age' | 'language', value: string) => sum(visits.filter((v) => v[key] === value));
  return (
    <section className="totals">
      <div className="filters">
        <label htmlFor="days">Show</label>
        <select id="days" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>The last 7 days</option>
          <option value={30}>The last 30 days</option>
          <option value={90}>The last 90 days</option>
        </select>
      </div>
      {!visits.length && !steps.length ? (
        <p className="panel">Nothing yet. Numbers appear here once adults play with the anonymous totals on.</p>
      ) : (
        <>
          <div className="numbers">
            <div>
              <b>{sum(visits)}</b>
              <strong>visits</strong>
              <p className="note">Each phone counts once a day for each age group.</p>
            </div>
            <div>
              <b>{at('start')}</b>
              <strong>stories started</strong>
              <p className="note">First plays only, not replays.</p>
            </div>
            <div>
              <b>{at('end')}</b>
              <strong>stories finished</strong>
              <p className="note">{percent(at('end'), at('start'))} of those started.</p>
            </div>
          </div>
          <div className="tables">
            <table>
              <caption>Visits</caption>
              <tbody>
                {(['18-40', '41-75'] as const).map((age) => (
                  <tr key={age}>
                    <th scope="row">{AGE[age]}</th>
                    <td>{by('age', age)}</td>
                  </tr>
                ))}
                {(['en', 'mr', 'hi'] as const).map((l) => (
                  <tr key={l}>
                    <th scope="row">{languageName(l)}</th>
                    <td>{by('language', l)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table>
              <caption>Where people stop</caption>
              <tbody>
                {STOPS.map(([from, to, label]) => (
                  <tr key={from}>
                    <th scope="row">{label}</th>
                    <td>{Math.max(0, at(from) - at(to))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <table>
            <caption>Stories</caption>
            <thead>
              <tr>
                <th scope="col">Story</th>
                <th scope="col">Started</th>
                <th scope="col">Finished</th>
              </tr>
            </thead>
            <tbody>
              {stories.map((s) => (
                <tr key={s.id}>
                  <th scope="row">
                    <a href={`#story-${s.id}`}>{title(s.id)}</a>
                  </th>
                  <td>{s.started}</td>
                  <td>{s.finished}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">
            Plays without internet, and players who turned this off, are missing here. With only a few players, a number can
            show who played.
          </p>
        </>
      )}
      {(players.length > 0 || report.settings.path) && (
        <table className="players">
          <caption>Players who share how they play</caption>
          <thead>
            <tr>
              <th scope="col">Pet name</th>
              <th scope="col">Days</th>
              <th scope="col">Finished</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p, i) => (
              <tr key={i}>
                <th scope="row">
                  <details>
                    <summary>{p.name}</summary>
                    <p className="note">
                      {[AGE[p.age], p.language && languageName(p.language), `last here on ${new Date(p.last).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`].filter(Boolean).join(', ')}
                    </p>
                    <ul>
                      {p.stories.map((s) => (
                        <li key={s.story}>
                          {title(s.story)}: {s.step === 'end' ? 'finished' : `stopped ${STOPS.find(([from]) => from === s.step)![2].toLowerCase()}`}
                        </li>
                      ))}
                      {!p.stories.length && <li>No story started yet</li>}
                    </ul>
                  </details>
                </th>
                <td>{p.days}</td>
                <td>
                  {p.stories.filter((s) => s.step === 'end').length} of {p.stories.length}
                </td>
              </tr>
            ))}
            {!players.length && (
              <tr>
                <th scope="row" colSpan={3}>
                  Nobody in this time.
                </th>
              </tr>
            )}
          </tbody>
        </table>
      )}
      {faults.length > 0 && (
        <details>
          <summary>Faults in the app ({faults.length})</summary>
          <ul className="faults">
            {faults.map((f) => (
              <li key={f.message + f.place + f.browser}>
                <strong>{f.message}</strong>
                <span className="note">
                  {f.n === 1 ? 'Once' : `${f.n} times, last`} on {when(f.last)}. {[f.browser, f.place].filter(Boolean).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function SettingsForm({ saved }: { saved: AppSettings }) {
  const server = useContext(Server)!;
  const [form, setForm] = useState(saved);
  const [note, setNote] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (part: Partial<AppSettings>) => {
    setForm({ ...form, ...part });
    setNote('');
  };
  const idIn = (company: Company) => form[company].id.match(COMPANIES[company].find)?.[0] ?? '';
  const isWrong = (company: Company) => form[company].id.trim() !== '' && !idIn(company);
  const wrong = isWrong('google') || isWrong('meta');
  const clean = (company: Company): Service => ({ id: idIn(company), on: form[company].on && idIn(company) !== '' });

  return (
    <form
      className="form measure"
      onSubmit={async (e) => {
        e.preventDefault();
        const settings = { ...form, google: clean('google'), meta: clean('meta') };
        setBusy(true);
        try {
          await server.saveSettings(settings);
          setForm(settings);
          setFailed(false);
          setNote('Saved. The app follows this the next time it opens. People who play already are asked about something new when they next change pages.');
        } catch (problem) {
          setFailed(true);
          setNote((problem as Error).message);
        }
        setBusy(false);
      }}
    >
      <h2>Settings</h2>
      <section className="panel">
        <h3>Our own numbers</h3>
        <label className="tick">
          <input type="checkbox" checked={form.counts} onChange={(e) => change({ counts: e.target.checked })} />
          <span>
            Anonymous totals
            <span className="note">Visits, stories started and finished, and where people stop. No name, no number for a person or phone.</span>
          </span>
        </label>
        <label className="tick">
          <input type="checkbox" checked={form.errors} onChange={(e) => change({ errors: e.target.checked })} />
          <span>
            Fault reports
            <span className="note">What broke, where, and in which browser. Kept for 90 days.</span>
          </span>
        </label>
        <label className="tick">
          <input type="checkbox" checked={form.path} onChange={(e) => change({ path: e.target.checked })} />
          <span>
            Pet names and how each person plays
            <span className="note">
              Only adults who say yes when the app asks. You see how far they get in each story, not what they choose. It is deleted
              when they change their mind, or after 90 days without playing.
            </span>
          </span>
        </label>
        <p className="note">Adults are told about the first two before anything is sent, and can turn them off in the app.</p>
      </section>
      {(['google', 'meta'] as const).map((company) => {
        const { name, id, example, note: about, wrong: hint } = COMPANIES[company];
        return (
          <section className="panel" key={company}>
            <h3>{name}</h3>
            <p>{about}</p>
            <label htmlFor={`${company}-id`}>{id}</label>
            <textarea
              id={`${company}-id`}
              rows={1}
              spellCheck={false}
              autoComplete="off"
              placeholder={example}
              value={form[company].id}
              aria-invalid={isWrong(company)}
              aria-describedby={`${company}-hint`}
              onChange={(e) => change({ [company]: { ...form[company], id: e.target.value } })}
            />
            <p id={`${company}-hint`} className={isWrong(company) ? 'wrong' : 'note'}>
              {isWrong(company) ? hint : idIn(company) ? `Found ${idIn(company)}. Only this ID is saved, not the code.` : 'You can paste the code as you got it.'}
            </p>
            <label className="tick">
              <input
                type="checkbox"
                checked={form[company].on && idIn(company) !== ''}
                disabled={!idIn(company)}
                onChange={(e) => change({ [company]: { ...form[company], on: e.target.checked } })}
              />
              Ask adults, and use it for those who say yes
            </label>
            {company === 'google' && (
              <p className="note">
                In Google Analytics, open the data stream and turn “Enhanced measurement” off. Otherwise Google also notes scrolling
                and the links people press, such as those to help pages.
              </p>
            )}
          </section>
        );
      })}
      <div className="save">
        <button className="main" disabled={wrong || busy}>
          Save
        </button>
        {note && <p role={failed ? 'alert' : 'status'}>{note}</p>}
      </div>
    </form>
  );
}
