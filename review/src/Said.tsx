import { useContext } from 'react';
import type { Problem } from '../../src/content/problems';
import { Comments } from './Part';
import { Recognition } from './recognition';
import { approvals, SUBJECT_ROLES, verdicts, versionOf, type Person, type State } from './rules';
import type { Dispatch } from './server';
import { ROLE, when } from './words';

interface Props {
  original: Problem;
  state: State;
}

/** What the story has, and what it still needs. */
export function Approvals({ original, state }: Props) {
  const recognition = useContext(Recognition);
  const version = versionOf(state, original.id);
  const latest = verdicts(state, original.id);
  const { given, needed, childExpertMissing, subjectExpertMissing } = approvals(state, original);
  const nameOf = (by: string) => state.people.find((p) => p.id === by)?.name;
  /** The reviewers who approved this text and agreed to be named. */
  const named = latest
    .filter((r) => r.verdict === 'approve')
    .flatMap((r) => state.people.filter((p) => p.id === r.by && recognition.choices(p).credit))
    .map((p) => `${p.name}, ${ROLE[p.role].toLowerCase()}`);
  return (
    <div className="panel">
      <h2>Approvals</h2>
      <p>
        {given} of {needed} for version {version}.
        {childExpertMissing && ' One has to come from a child psychologist.'}
        {subjectExpertMissing &&
          ` One has to come from a ${SUBJECT_ROLES[original.subject].map((r) => ROLE[r].toLowerCase()).join(' or ')}.`}
      </p>
      <ul className="plain">
        {latest.map((r) => (
          <li key={r.by}>
            <strong>{r.verdict === 'approve' ? 'Approved' : 'Changes asked'}</strong>
            <span className="note">
              {nameOf(r.by)}, {when(r.at)}
            </span>
          </li>
        ))}
      </ul>
      {named.length > 0 && <p className="note">Agreed to be named in the app: {named.join(' and ')}</p>}
    </div>
  );
}

/** Everything that happened with the story, the newest first. */
export function History({ original: { id }, state, me, dispatch }: Props & { me: Person; dispatch: Dispatch }) {
  const nameOf = (by: string) => state.people.find((p) => p.id === by)?.name;
  return (
    <div className="panel">
      <h2>History</h2>
      <Comments {...{ state, me, dispatch }} comments={state.comments.filter((c) => c.storyId === id && c.part === 'story')} />
      <ul className="plain">
        {state.log
          .filter((e) => e.storyId === id)
          .reverse()
          .map((e, i) => (
            <li key={i}>
              {e.text}
              <span className="note">
                {nameOf(e.by)}, {when(e.at)}
              </span>
            </li>
          ))}
      </ul>
      {!state.log.some((e) => e.storyId === id) && <p className="note">Nobody has reviewed this story yet.</p>}
    </div>
  );
}
