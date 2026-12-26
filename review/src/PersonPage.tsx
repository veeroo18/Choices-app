import { useContext, useState } from 'react';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { Medal } from './Medal';
import { BADGE, BADGES, MEDALS, Recognition } from './recognition';
import { isExpert, textOf, type Choices, type Person, type State } from './rules';
import { ROLE, when } from './words';

/** One reviewer. Some parts are for that reviewer alone, and the page says which. */
export function PersonPage({ person, me, state }: { person: Person; me: Person; state: State }) {
  const recognition = useContext(Recognition);
  const { contribution, ranking, isLead, choices } = recognition;
  const own = person.id === me.id;
  const admin = me.role === 'admin';
  if (person.role === 'admin' || (!own && !admin && !choices(person).listed))
    return (
      <main className="page">
        <h1>{person.name}</h1>
        <p className="lead">This page is not shown.</p>
        <a className="outline" href="#reviewers">
          All reviewers
        </a>
      </main>
    );
  const count = contribution(person);
  const earned = recognition.medals(person);
  const badges = recognition.badges(person);
  const nextMedal = MEDALS.find((m) => !earned.includes(m));
  const place = ranking('this').find((r) => r.person.id === person.id && r.count > 0)?.place;
  const listed = ranking('this').length;
  const inApp = state.stories.filter((s) => s.id in state.live && recognition.counts(person, s.id));
  const thanks = state.thanks.filter((t) => t.to === person.id);
  return (
    <main className="page person">
      <a className="back" href="#reviewers">
        <Icon name="left" />
        All reviewers
      </a>
      <header>
        <h1>{person.name}</h1>
        <p className="lead">{ROLE[person.role]}</p>
        {isLead(person) && <p className="chip">Lead {ROLE[person.role].toLowerCase()} this month</p>}
      </header>

      <section className="numbers">
        <div>
          <b>{count.all}</b>
          <strong>{count.all === 1 ? 'Contribution' : 'Contributions'}</strong>
          <span>{count.this} this month</span>
          {place && (
            <span>
              Place {place} of {listed} this month
            </span>
          )}
        </div>
        {own && (
          <div className="private">
            <b>{recognition.live(person)}</b>
            <strong>Reviewed stories in the app</strong>
            <span>Players can read them now. Only you see this number.</span>
          </div>
        )}
      </section>

      <section>
        <h2>Medals</h2>
        <ul className="medals">
          {MEDALS.map((m) => (
            <li key={m.id}>
              <Medal medal={m} earned={earned.includes(m)} />
              <strong>{m.name}</strong>
              <span className="note">{earned.includes(m) ? 'Earned' : `At ${m.at}`}</span>
            </li>
          ))}
        </ul>
        {own && nextMedal && (
          <p>
            {nextMedal.at - count.all} more {nextMedal.at - count.all === 1 ? 'contribution' : 'contributions'} for{' '}
            {nextMedal.name.toLowerCase()}. There is no rush, and nothing is ever taken away.
          </p>
        )}
      </section>

      <section>
        <h2>Badges</h2>
        <ul className="badge-list">
          {BADGES.filter((b) => own || badges.includes(b)).map((b) => (
            <li key={b} data-earned={badges.includes(b)}>
              <span className="check">{badges.includes(b) && <Icon name="tick" />}</span>
              <span>
                <strong>{BADGE[b].name}</strong>
                <span className="note">{BADGE[b].how}</span>
              </span>
            </li>
          ))}
        </ul>
        {!own && !badges.length && <p>No badges yet.</p>}
      </section>

      {own && inApp.length > 0 && (
        <section>
          <h2>Now in the app</h2>
          <p>You reviewed these stories, and players can read them now.</p>
          <ul className="written">
            {inApp.map((s) => (
              <li key={s.id}>
                <a href={`#story-${s.id}`}>{typeset(textOf(state, s).title)}</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {own && isExpert(person) && <Opens person={person} />}
      {(own || admin) && (thanks.length > 0 || admin) && (
        <section>
          <h2>Thanks</h2>
          {thanks.map((t) => (
            <blockquote key={t.at}>
              <p>{t.text}</p>
              <footer className="note">
                {state.people.find((p) => p.role === 'admin')?.name}, {when(t.at)}
              </footer>
            </blockquote>
          ))}
          {admin && <ThankForm person={person} />}
        </section>
      )}
      {own && <MyChoices person={person} />}
      {admin && (
        <section>
          <h2>Between you and {person.name}</h2>
          <p>
            {state.fee[person.id]
              ? 'Would like to talk about an honorary fee.'
              : 'Has not asked to talk about an honorary fee.'}{' '}
            {choices(person).credit ? 'Agrees to be named in the app.' : 'Has not agreed to be named in the app.'}
          </p>
          <p className="note">Nobody else sees the wish for a fee, and it has no link to the score.</p>
        </section>
      )}
    </main>
  );
}

function Opens({ person }: { person: Person }) {
  const { state, live, votesOpen, canWrite } = useContext(Recognition);
  const now = live(person);
  const rows = [
    { open: votesOpen(person), at: state.limits.vote, name: 'Vote for stories', text: 'Say which stories and ideas from other professions you like. In your own field you review instead.' },
    { open: canWrite(person), at: state.limits.write, name: 'Write stories', text: 'Write a story for the app. Others review it, like any other.' },
  ];
  return (
    <section className="private">
      <h2>What your reviews open</h2>
      <ul className="opens">
        {rows.map((r) => (
          <li key={r.name} data-open={r.open}>
            <strong>{r.name}</strong>
            <span>{r.text}</span>
            <span className="state">{r.open ? 'Open for you' : `${now} of ${r.at} stories in the app`}</span>
          </li>
        ))}
      </ul>
      <a className="outline" href="#write">
        {canWrite(person) ? 'Write a story' : 'Send a story idea'}
      </a>
    </section>
  );
}

function ThankForm({ person }: { person: Person }) {
  const { dispatch } = useContext(Recognition);
  const [text, setText] = useState('');
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (text.trim() && (await dispatch({ type: 'thank', to: person.id, text: text.trim() }))) setText('');
      }}
    >
      <label htmlFor="thanks">Thank {person.name}</label>
      <textarea id="thanks" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="note">Name the review that helped. Only {person.name} sees it.</p>
      <button className="main" disabled={!text.trim()}>
        Send thanks
      </button>
    </form>
  );
}

function MyChoices({ person }: { person: Person }) {
  const { state, dispatch, choices, contribution } = useContext(Recognition);
  const mine = choices(person);
  const set = (next: Partial<Choices>) => dispatch({ type: 'choices', choices: { ...mine, ...next } });
  return (
    <section className="form my-choices">
      <h2>Your choices</h2>
      <label className="tick">
        <input id="listed" type="checkbox" checked={mine.listed} onChange={(e) => set({ listed: e.target.checked })} />
        <span>
          Show me on the Reviewers page
          <span className="note">Without this, other reviewers don’t see your page or your number. The Record still names who reviewed what.</span>
        </span>
      </label>
      <label className="tick">
        <input id="credit" type="checkbox" checked={mine.credit} onChange={(e) => set({ credit: e.target.checked })} />
        <span>
          Name me in the app
          <span className="note">
            On the stories you approved: “Reviewed by {person.name}, {ROLE[person.role].toLowerCase()}”. The app doesn’t show
            names yet, so this is for later.
          </span>
        </span>
      </label>
      <label className="tick">
        <input
          id="fee"
          type="checkbox"
          checked={state.fee[person.id] ?? false}
          onChange={(e) => dispatch({ type: 'fee', talk: e.target.checked })}
        />
        <span>
          I would like to talk about an honorary fee
          <span className="note">Only the admin sees this. It changes nothing about your score or your place.</span>
        </span>
      </label>
      {contribution(person).all > 0 && (
        <div className="row">
          <a className="outline" href={`#certificate-${person.id}`}>
            See my certificate
          </a>
        </div>
      )}
    </section>
  );
}

export function Certificate({ person, me }: { person: Person; me: Person }) {
  const { contribution, medals, example } = useContext(Recognition);
  const medal = medals(person).at(-1);
  if (person.id !== me.id && me.role !== 'admin') return null;
  const { all } = contribution(person);
  return (
    <main className="page">
      <a className="back no-print" href={`#person-${person.id}`}>
        <Icon name="left" />
        Back
      </a>
      <article className="certificate">
        {medal && <Medal medal={medal} />}
        <p>With thanks to</p>
        <h1>{person.name}</h1>
        <p className="lead">
          {ROLE[person.role]}, who gave their time and knowledge to review stories that help people of every age make
          thoughtful choices.
        </p>
        <p>
          <strong>
            {all} {all === 1 ? 'contribution' : 'contributions'}
          </strong>{' '}
          up to {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        <p className="signature">Signature</p>
      </article>
      <button className="main no-print" onClick={() => print()}>
        Print or save as PDF
      </button>
      <p className="note no-print">The app’s name and your signature come here later.{example && ' Printing may not work in this click-through version.'}</p>
    </main>
  );
}
