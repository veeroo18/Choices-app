import { useContext, useState } from 'react';
import { AGE_SETS, SUBJECTS, type AgeSet, type Subject } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { PathMap } from './PathMap';
import { Player } from './Player';
import { HELP, missing, newStory, Recognition, rulesFor, withHints, type Draft } from './recognition';
import { fieldsOf, inField, isExpert, partsOf, statusOf, textOf, withText, type Person, type State } from './rules';
import { StatusChip } from './StatusChip';
import { VoteButton } from './Votes';
import { AGE, partName, ROLE, SUBJECT, when } from './words';

interface Props {
  route: string;
  me: Person;
  state: State;
}

export function Write({ route, me, state }: Props) {
  const { drafts: all, canWrite, live } = useContext(Recognition);
  const draft = all.find((d) => route === `write-${d.id}` && d.by === me.id);
  if (draft && canWrite(me)) return <Desk draft={draft} />;
  const admin = me.role === 'admin';
  const drafts = all.filter((d) => d.by === me.id);
  const written = state.stories.filter((s) => (admin ? state.authors[s.id] : state.authors[s.id] === me.id));
  return (
    <main className="page write">
      <h1>{admin ? 'Ideas and stories by reviewers' : 'Write'}</h1>
      <p className="lead">
        {admin
          ? 'Their stories go through the same reviews as all others.'
          : canWrite(me)
            ? 'Your stories go through the same reviews as all others.'
            : `Story writing opens after ${state.limits.write} reviewed stories that are in the app. You have ${live(me)}.`}
      </p>
      {canWrite(me) && <Start me={me} />}
      {canWrite(me) && drafts.length > 0 && (
        <section>
          <h2>Not finished</h2>
          <p className="note">Kept in this browser only. Nobody else can see it until you send it.</p>
          <ul className="written">
            {drafts.map((d) => (
              <li key={d.id}>
                <a href={`#write-${d.id}`}>{d.story.title || 'Story without a title'}</a>
                <span className="note">
                  {AGE[d.story.ageSet]}, {SUBJECT[d.story.subject].toLowerCase()}. {missing(d.story) ?? 'Ready to send.'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {written.length > 0 && (
        <section>
          <h2>Sent for review</h2>
          <ul className="written">
            {written.map((s) => (
              <li key={s.id}>
                <a href={`#story-${s.id}`}>{typeset(textOf(state, s).title)}</a>
                <StatusChip status={statusOf(state, s)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {isExpert(me) && <IdeaForm />}
      <Ideas me={me} state={state} />
    </main>
  );
}

function Start({ me }: { me: Person }) {
  const { drafts, setDrafts } = useContext(Recognition);
  const ages = AGE_SETS.filter((ageSet) => SUBJECTS.some((subject) => inField(me.role, { ageSet, subject })));
  const subjects = SUBJECTS.filter((subject) => inField(me.role, { ageSet: ages[0], subject }));
  const [age, setAge] = useState<AgeSet>(ages[0]);
  const [subject, setSubject] = useState<Subject>(subjects[0]);
  return (
    <form
      className="form start"
      onSubmit={(e) => {
        e.preventDefault();
        const id = `${age}-${subject}-r${Date.now().toString(36)}`;
        setDrafts([...drafts, { id, by: me.id, story: newStory(id, age, subject) }]);
        location.hash = `write-${id}`;
      }}
    >
      <h2>A new story</h2>
      <label htmlFor="write-age">For whom</label>
      <select id="write-age" value={age} onChange={(e) => setAge(e.target.value as AgeSet)}>
        {ages.map((a) => (
          <option key={a} value={a}>
            {AGE[a]}
          </option>
        ))}
      </select>
      <label htmlFor="write-subject">About</label>
      <select id="write-subject" value={subject} onChange={(e) => setSubject(e.target.value as Subject)}>
        {subjects.map((s) => (
          <option key={s} value={s}>
            {SUBJECT[s]}
          </option>
        ))}
      </select>
      <button className="main">Start writing</button>
    </form>
  );
}

function IdeaForm() {
  const { dispatch } = useContext(Recognition);
  const [text, setText] = useState('');
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (text.trim() && (await dispatch({ type: 'idea', text: text.trim() }))) setText('');
      }}
    >
      <h2>Send a story idea</h2>
      <label htmlFor="idea">A situation from your work that people should practise</label>
      <textarea id="idea" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="note">Everyone on this site can read it. Leave out names and anything that could point to a real person.</p>
      <button className="main" disabled={!text.trim()}>
        Send idea
      </button>
    </form>
  );
}

function Ideas({ me, state }: { me: Person; state: State }) {
  const { votes, votesOpen } = useContext(Recognition);
  const roleOf = (id: string) => state.people.find((p) => p.id === id)!;
  if (!state.ideas.length) return <p>No story ideas yet.</p>;
  return (
    <section>
      <h2>Story ideas</h2>
      {!votesOpen(me) && isExpert(me) && (
        <p>You can vote for ideas from other professions after {state.limits.vote} reviewed stories that are in the app.</p>
      )}
      {[...state.ideas].reverse().map((i) => {
        const by = roleOf(i.by);
        const count = votes(i.id).length;
        return (
          <article className="idea" key={i.id}>
            <p>{i.text}</p>
            <p className="note">
              {by.name}, {ROLE[by.role].toLowerCase()}, {when(i.at)}. {count} {count === 1 ? 'vote' : 'votes'}
            </p>
            <VoteButton id={i.id} me={me} what="idea" />
          </article>
        );
      })}
    </section>
  );
}

/** Every text of the story beside the story as a player gets it. It saves with every letter. */
function Desk({ draft }: { draft: Draft }) {
  const { drafts, setDrafts, dispatch, example } = useContext(Recognition);
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [at, setAt] = useState('opening');
  const [seen, setSeen] = useState<string[]>([]);
  const { story } = draft;
  const save = (next: typeof story) => setDrafts(drafts.map((d) => (d.id === draft.id ? { ...d, story: next } : d)));
  const left = missing(story);
  const setSource = (change: Partial<NonNullable<typeof story.source>>) => {
    const { source, ...rest } = story;
    const next = { title: '', url: '', ...source, ...change };
    save(next.title || next.url ? { ...rest, source: next } : rest);
  };
  const send = async () => {
    if (!(await dispatch({ type: 'sendStory', story }))) return;
    location.hash = `story-${story.id}`;
    setDrafts(drafts.filter((d) => d.id !== draft.id));
  };
  return (
    <main className="page">
      <a className="back" href="#write">
        Back to Write
      </a>
      <header className="story-head">
        <div>
          <h1>{story.title || 'New story'}</h1>
          <p>
            {AGE[story.ageSet]}, {SUBJECT[story.subject].toLowerCase()}. Four decisions, four endings.
          </p>
        </div>
        {example && (
          <button className="quiet" onClick={() => save(example(story))}>
            Fill with example texts
          </button>
        )}
      </header>
      <div className="tabs desk-tabs" role="group" aria-label="Parts of this page">
        <button aria-pressed={tab === 'write'} onClick={() => setTab('write')}>
          Write
        </button>
        <button aria-pressed={tab === 'preview'} onClick={() => setTab('preview')}>
          Preview
        </button>
      </div>
      <div className="desk" data-tab={tab}>
        <section className="desk-preview">
          <Player story={withHints(story)} seen={seen} onSeen={(e) => setSeen([...new Set([...seen, e])])} onAt={setAt} />
        </section>
        <section className="editor">
          <PathMap
            story={story}
            at={at}
            seen={[]}
            marked={[]}
            onPick={(part) => document.getElementById(`part-${part}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          />
          {partsOf(story).map((part) => (
            <fieldset key={part} id={`part-${part}`} className="part-form">
              <legend>{partName(part)}</legend>
              <p className="note">{HELP[part] ?? 'Where these choices lead. Kind and true, never a punishment.'}</p>
              {fieldsOf(story, part).map((f) => {
                const id = `write-${f.path.join('-')}`;
                return (
                  <div key={id} data-wrong={f.value.length > f.max}>
                    <label htmlFor={id}>{f.name}</label>
                    <textarea
                      id={id}
                      rows={f.max > 100 ? 3 : 1}
                      value={f.value}
                      aria-describedby={`${id}-n`}
                      // The spaces at the ends stay while someone is still typing.
                      onChange={(e) => save(withText(story, [{ path: f.path, value: e.target.value.replace(/\n/g, ' ') }], true))}
                    />
                    <span id={`${id}-n`} className="note">
                      {f.value.length} of {f.max} letters{f.value.length > f.max && '. Too long for the screen'}
                    </span>
                  </div>
                );
              })}
              {story.cards[part] && <Safer story={story} part={part} save={save} />}
            </fieldset>
          ))}
          <fieldset className="part-form">
            <legend>Source</legend>
            <p className="note">
              {story.subject === 'cyber-security'
                ? 'Where the facts come from, such as a government or bank page. The helpline for this age is added by itself.'
                : 'Only if the story states facts, such as an amount or a rule.'}
            </p>
            <div>
              <label htmlFor="write-source">Name of the source</label>
              <input id="write-source" maxLength={200} value={story.source?.title ?? ''} onChange={(e) => setSource({ title: e.target.value })} />
            </div>
            <div>
              <label htmlFor="write-source-url">Its address</label>
              <input
                id="write-source-url"
                type="url"
                maxLength={500}
                value={story.source?.url ?? ''}
                onChange={(e) => setSource({ url: e.target.value })}
              />
            </div>
          </fieldset>
          <div className="save">
            <p>{left ? `${left} Your text is saved in this browser as you write.` : rulesFor(story)}</p>
            <button className="main" disabled={left !== undefined} onClick={send}>
              Send for review
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

function Safer({ story, part, save }: { story: Draft['story']; part: string; save: (s: Draft['story']) => void }) {
  const card = story.cards[part];
  const id = `safer-${part}`;
  return (
    <div>
      <label htmlFor={id}>Is one choice clearly safer?</label>
      <select
        id={id}
        value={card.left.safer ? 'left' : card.right.safer ? 'right' : ''}
        onChange={(e) => {
          const next = structuredClone(story);
          for (const side of ['left', 'right'] as const) {
            if (side === e.target.value) next.cards[part][side].safer = true;
            else delete next.cards[part][side].safer;
          }
          save(next);
        }}
      >
        <option value="">No, both are fair</option>
        <option value="left">Yes, the left one</option>
        <option value="right">Yes, the right one</option>
      </select>
    </div>
  );
}
