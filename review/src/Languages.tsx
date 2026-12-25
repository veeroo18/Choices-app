import { useContext, useRef, useState } from 'react';
import { LANGUAGE_NAMES, type Translated } from '../../src/content/languages';
import { AGE_SETS, type Problem } from '../../src/content/problems';
import { translate } from '../../src/content/translations';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { Player } from './Player';
import {
  fieldsOf,
  LANGUAGE,
  partsOf,
  textOf,
  TRANSLATED,
  translationOf,
  translationStatus,
  translationVerdicts,
  versionOf,
  type Person,
  type State,
  type TranslationStatus,
} from './rules';
import { Server, type Dispatch } from './server';
import { AGE, partName, SUBJECT, TRANSLATION_STATUS, when } from './words';

/** The way from the English stories to the other languages, and back. */
export const LanguageLinks = ({ now }: { now: Translated | 'en' }) => (
  <nav className="languages" aria-label="Language of the stories">
    {(['en', ...TRANSLATED] as const).map((l) => (
      <a key={l} lang={l} href={l === 'en' ? '#stories' : `#language-${l}`} aria-current={l === now ? 'page' : undefined}>
        {LANGUAGE_NAMES[l]}
      </a>
    ))}
  </nav>
);

const Chip = ({ status }: { status: TranslationStatus }) => (
  <span className="chip" data-status={status === 'old' ? 'changes' : status}>
    {TRANSLATION_STATUS[status]}
  </span>
);

interface ListProps {
  language: Translated;
  state: State;
  me: Person;
  dispatch: Dispatch;
}

export function TranslationList({ language, state, me, dispatch }: ListProps) {
  const server = useContext(Server);
  const statusOf = (s: Problem) => translationStatus(state, language, s.id);
  const made = state.stories.filter((s) => statusOf(s) !== 'missing');
  const missing = state.stories.length - made.length;
  const waiting = made.filter((s) => statusOf(s) === 'review' || (me.role !== 'admin' && statusOf(s) === 'old'));
  return (
    <main className="page">
      <LanguageLinks now={language} />
      <h1>{LANGUAGE[language]}</h1>
      <p className="lead">
        {waiting.length
          ? `${waiting.length} ${waiting.length === 1 ? 'translation is' : 'translations are'} waiting for someone who reads ${LANGUAGE[language]} well.`
          : 'No translation is waiting for a check.'}
      </p>
      <p className="note">
        One approval is enough. The app shows English for a story that has no translation.
      </p>
      {AGE_SETS.filter((a) => made.some((s) => s.ageSet === a)).map((a) => (
        <section key={a} className="translations">
          <h2>{AGE[a]}</h2>
          <ul>
            {made
              .filter((s) => s.ageSet === a)
              .map((s) => (
                <li key={s.id}>
                  <a href={`#${language}-${s.id}`}>
                    <strong lang={language}>{typeset(translationOf(state, language, s.id)!.title)}</strong>
                    <span>
                      {typeset(textOf(state, s).title)}, {SUBJECT[s.subject].toLowerCase()}
                    </span>
                  </a>
                  <Chip status={statusOf(s)} />
                </li>
              ))}
          </ul>
        </section>
      ))}
      {missing > 0 && (
        <p className="missing">
          {missing} {missing === 1 ? 'story has' : 'stories have'} no {LANGUAGE[language]} translation yet.
        </p>
      )}
      {server && me.role === 'admin' && <AddTranslations {...{ language, dispatch }} />}
    </main>
  );
}

/** Takes a file in the same form as `src/content/translations`. */
function AddTranslations({ language, dispatch }: { language: Translated; dispatch: Dispatch }) {
  const [problem, setProblem] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const add = async (file: File) => {
    setProblem('');
    try {
      await dispatch({ type: 'addTranslations', language, translations: JSON.parse(await file.text()) });
    } catch {
      setProblem('That file does not hold translations.');
    }
    input.current!.value = '';
  };
  return (
    <section className="settings">
      <h2>Add {LANGUAGE[language]} translations</h2>
      <label htmlFor="translations-file">Translation file (.json)</label>
      <input
        id="translations-file"
        ref={input}
        type="file"
        accept=".json,application/json"
        onChange={(e) => e.target.files?.[0] && add(e.target.files[0])}
      />
      <p className="note">Each one becomes a new version that needs a check. Nothing reaches the app before your sign-off.</p>
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}

interface PageProps extends ListProps {
  original: Problem;
}

export function TranslationPage({ language, original, state, me, dispatch }: PageProps) {
  const { id } = original;
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [playing, setPlaying] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const now = translationOf(state, language, id)!;
  const status = translationStatus(state, language, id);
  const english = textOf(state, original);
  const before = textOf(state, original, now.of);
  const canEdit = me.role === 'admin' || me.role === 'language-checker';
  const rows = partsOf(english).map((part) => ({
    part,
    fields: fieldsOf(english, part).map((f) => {
      const same = (g: { path: string[] }) => g.path.join() === f.path.join();
      const key = f.path.join();
      const text = fieldsOf(now, part).find(same)!.value;
      return { ...f, key, text, typed: (values[key] ?? text).trim(), was: fieldsOf(before, part).find(same)!.value };
    }),
  }));
  const all = rows.flatMap((r) => r.fields);
  const changes = all.filter((f) => f.typed !== f.text);
  const wrong = changes.some((f) => !f.typed || f.typed.length > f.max);
  const save = async (list: typeof changes) => {
    const texts = list.map(({ path, typed }) => ({ path, value: typed }));
    if (!(await dispatch({ type: 'translate', language, storyId: id, version: now.version, of: versionOf(state, id), changes: texts }))) return;
    setValues({});
    setEditing(false);
    scrollTo(0, 0);
  };
  return (
    <main className="page translation">
      <a className="back" href={`#language-${language}`}>
        <Icon name="left" />
        All {LANGUAGE[language]} stories
      </a>
      <header className="story-head">
        <div>
          <h1 lang={language}>{typeset(now.title)}</h1>
          <p>
            {typeset(english.title)}. {AGE[original.ageSet]}. {LANGUAGE[language]} version {now.version}, made from English version {now.of}.
          </p>
        </div>
        <Chip status={status} />
      </header>
      {status === 'old' && (
        <div className="notice">
          <p>
            The English story has changed since this was made. Until this fits again, the app shows the new story in English. The changed texts are marked below.
          </p>
          {canEdit && !editing && (
            <button className="quiet" onClick={() => save([])}>
              The {LANGUAGE[language]} still fits, nothing has to change
            </button>
          )}
        </div>
      )}
      <div className="row">
        <button className="outline" onClick={() => setPlaying(!playing)}>
          {playing ? 'Close the player' : `Play it in ${LANGUAGE[language]}`}
        </button>
        {canEdit && !editing && (
          <button className="outline" onClick={() => setEditing(true)}>
            Correct the {LANGUAGE[language]}
          </button>
        )}
      </div>
      {playing && (
        <div lang={language} className="playing">
          <Player
            key={`${now.version}-${english.title}`}
            story={translate(english, now)}
            seen={seen}
            onSeen={(ending) => setSeen((s) => [...new Set([...s, ending])])}
            onAt={() => {}}
          />
        </div>
      )}
      <form
        className="pairs"
        onSubmit={(e) => {
          e.preventDefault();
          save(changes);
        }}
      >
        {rows.map(({ part, fields }) => (
          <section key={part}>
            <h2>{partName(part)}</h2>
            {fields.map((f) => {
              const box = `text-${f.path.join('-')}`;
              return (
                <div key={f.key} className="pair" data-changed={f.was !== f.value}>
                  <div>
                    <span className="note">{f.name}</span>
                    <p>{typeset(f.value)}</p>
                    {f.was !== f.value && <del>Before: {typeset(f.was)}</del>}
                  </div>
                  {editing ? (
                    <div data-wrong={!f.typed || f.typed.length > f.max}>
                      <label className="note" htmlFor={box}>
                        {f.name} in {LANGUAGE[language]}
                      </label>
                      <textarea
                        id={box}
                        lang={language}
                        rows={f.max > 100 ? 3 : 1}
                        value={values[f.key] ?? f.text}
                        aria-describedby={`${box}-n`}
                        onChange={(e) => setValues({ ...values, [f.key]: e.target.value.replace(/\n/g, ' ') })}
                      />
                      <span id={`${box}-n`} className="note">
                        {f.typed ? `${f.typed.length} of ${f.max} letters${f.typed.length > f.max ? '. Too long for the screen' : ''}` : 'This can’t be empty'}
                      </span>
                    </div>
                  ) : (
                    <div>
                      <span className="note">{LANGUAGE[language]}</span>
                      <p lang={language}>{typeset(f.text)}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ))}
        {editing && (
          <div className="row save">
            <button className="main" disabled={wrong || !changes.length}>
              Save new version
            </button>
            <button
              type="button"
              className="outline"
              onClick={() => {
                setValues({});
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
        )}
      </form>
      {!editing && <Decide key={`${me.id}-${now.version}`} {...{ language, original, state, me, dispatch, status }} version={now.version} />}
    </main>
  );
}

const QUESTIONS = ['It says the same as the English.', 'It sounds natural for this age.', 'Nothing in it can be misunderstood.'];

function Decide(props: PageProps & { status: TranslationStatus; version: number }) {
  const { language, original, state, me, dispatch, status, version } = props;
  const [ticks, setTicks] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState('');
  const latest = translationVerdicts(state, language, original.id);
  const mine = latest.find((r) => r.by === me.id);
  const review = { type: 'reviewTranslation', language, storyId: original.id, version } as const;
  return (
    <div className="panel strong decide-translation">
      <h2>{me.role === 'admin' ? 'Checks of this version' : 'Your check'}</h2>
      {latest.map((r) => (
        <div key={r.by} className="comment">
          <p>
            <strong>{r.verdict === 'approve' ? 'Approved' : 'Changes asked'}</strong>
          </p>
          {r.comment && <p>{r.comment}</p>}
          <p className="note">
            {state.people.find((p) => p.id === r.by)?.name}, {when(r.at)}
          </p>
        </div>
      ))}
      {me.role === 'admin' ? (
        <p>
          {status === 'ready'
            ? 'It goes to the app with your next release.'
            : status === 'review'
              ? `Waiting for someone who reads ${LANGUAGE[language]} well. As admin you can correct it, but not approve it.`
              : 'Correct the text. The new version then waits for a check.'}
        </p>
      ) : status === 'old' ? (
        <p>It can be approved once it fits the new English text.</p>
      ) : asking ? (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (text.trim() && (await dispatch({ ...review, verdict: 'changes', comment: text.trim() }))) setAsking(false);
          }}
        >
          <label htmlFor="ask-translation">What has to change?</label>
          <textarea id="ask-translation" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="main" disabled={!text.trim()}>
            Ask for changes
          </button>
          <button type="button" className="outline" onClick={() => setAsking(false)}>
            Go back
          </button>
        </form>
      ) : (
        <div className="form">
          {mine?.verdict !== 'approve' && (
            <>
              <p className="note">Please approve only if you read {LANGUAGE[language]} well.</p>
              {QUESTIONS.map((q, i) => (
                <label key={q} className="tick">
                  <input
                    id={`check-${i}`}
                    type="checkbox"
                    checked={ticks.includes(q)}
                    onChange={(e) => setTicks(e.target.checked ? [...ticks, q] : ticks.filter((t) => t !== q))}
                  />
                  {q}
                </label>
              ))}
              <button
                className="main"
                disabled={ticks.length < QUESTIONS.length}
                onClick={() => dispatch({ ...review, verdict: 'approve' })}
              >
                Approve the {LANGUAGE[language]}
              </button>
            </>
          )}
          <button className="outline" onClick={() => setAsking(true)}>
            Ask for changes
          </button>
        </div>
      )}
    </div>
  );
}
