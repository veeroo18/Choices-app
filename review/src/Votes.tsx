import { useContext } from 'react';
import type { Problem } from '../../src/content/problems';
import { Medal } from './Medal';
import { MEDALS, Recognition } from './recognition';
import { canVoteFor, isExpert, type Person } from './rules';

/** Says whether this story counts for the reviewer, and what it brought. */
export function Counted(props: { original: Problem; me: Person; seen: string[]; reviewed: boolean }) {
  const { original, me, seen, reviewed } = props;
  const recognition = useContext(Recognition);
  if (!reviewed) return null;
  const endings = Object.keys(original.endings).length;
  if (!recognition.counts(me, original.id))
    // Between the answer and the step that says every ending was seen, there is nothing to tell yet.
    return seen.length >= endings ? null : (
      <p className="notice">
        You have seen {seen.length} of {endings} endings. The review counts for your page once you have seen them all.
      </p>
    );
  const { all } = recognition.contribution(me);
  const medal = MEDALS.find((m) => m.at === all);
  return (
    <div className="panel counted" role="status">
      {medal && <Medal medal={medal} />}
      <p>
        <strong>{medal ? `${medal.name} medal. Thank you!` : 'Thank you. This story counts.'}</strong>
      </p>
      <p>
        You are at {all} {all === 1 ? 'contribution' : 'contributions'}. <a href={`#person-${me.id}`}>My page</a>
      </p>
    </div>
  );
}

interface VotesProps {
  original: Problem;
  me: Person;
  /** This person has reviewed the text as it is now. */
  reviewed: boolean;
  inOwnField: boolean;
  own: boolean;
}

/** People review in their own profession, and vote for stories outside it. */
export function Votes({ original, me, reviewed, inOwnField, own }: VotesProps) {
  const recognition = useContext(Recognition);
  const votes = recognition.votes(original.id);
  const count = votes.length
    ? `${votes.length} ${votes.length === 1 ? 'reviewer from another field likes' : 'reviewers from other fields like'} this story.`
    : 'No votes yet.';
  if (me.role !== 'admin' && !isExpert(me)) return null;
  return (
    <div className="panel">
      <h2>Votes</h2>
      {me.role === 'admin' || own ? (
        <p>{count}</p>
      ) : inOwnField ? (
        <p>{reviewed ? count : 'This story is in your field, so you review it. You see its votes after your review.'}</p>
      ) : !recognition.votesOpen(me) ? (
        <p>
          Voting opens for you after {recognition.state.limits.vote} reviewed stories that are in the app. You have{' '}
          {recognition.live(me)}.
        </p>
      ) : (
        <>
          <p>{count}</p>
          <VoteButton id={original.id} me={me} what="story" />
          <p className="note">A vote is not an approval. It shows which stories to write more of.</p>
        </>
      )}
    </div>
  );
}

export function VoteButton({ id, me, what }: { id: string; me: Person; what: 'story' | 'idea' }) {
  const { state, votes, dispatch } = useContext(Recognition);
  if (!canVoteFor(state, id, me)) return null;
  const mine = votes(id).includes(me.id);
  return (
    <button className={mine ? 'main' : 'outline'} aria-pressed={mine} onClick={() => dispatch({ type: 'vote', id, on: !mine })}>
      {mine ? 'You voted for it' : `Vote for this ${what}`}
    </button>
  );
}
