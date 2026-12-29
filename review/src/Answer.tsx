import { useState } from 'react';
import type { Problem } from '../../src/content/problems';
import { typeset } from '../../src/content/typography';
import { Icon } from '../../src/ui/icons';
import { partsOf, type Action } from './rules';
import type { Dispatch } from './server';
import { partName } from './words';

interface Remark {
  part: string;
  text: string;
}

/**
 * The steps for the record. Remarks that can wait come with an approval. If one can't wait, the answer
 * asks for changes, and the remark on the whole story goes with that.
 */
export function stepsFor(storyId: string, version: number, remarks: Remark[], canWait: boolean): Action[] {
  const approve: Action = { type: 'review', storyId, version, verdict: 'approve' };
  if (!remarks.length) return [approve];
  if (canWait) return [{ type: 'notes', storyId, version, notes: remarks.map((r) => ({ kind: 'suggestion', ...r })) }, approve];
  const main = remarks.find((r) => r.part === 'story') ?? remarks[0];
  const comment = main.part === 'story' ? main.text : `${partName(main.part)}: ${main.text}`;
  return [
    ...remarks.filter((r) => r !== main).map((r): Action => ({ type: 'comment', storyId, ...r, must: true })),
    { type: 'review', storyId, version, verdict: 'changes', comment },
  ];
}

/** What a reviewer has written and not sent yet. It stays in this browser, so a closed page loses nothing. */
interface Draft {
  version: number;
  /** By the part of the story, or "story" for the whole of it. */
  remarks: Record<string, string>;
  /** After a failure the next try goes on where this one stopped, so that nothing is saved twice. */
  half?: { canWait: boolean; kept: number };
}

export type AnswerTools = ReturnType<typeof useAnswer>;

export function useAnswer(by: string, story: Problem, version: number, dispatch: Dispatch) {
  const key = `story-review-answer ${by} ${story.id}`;
  const empty: Draft = { version, remarks: {} };
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const saved: Draft | null = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (saved?.remarks && !(saved.half && saved.version !== version)) return saved;
    } catch {
      // Storage can be blocked. The remarks are then gone after a reload.
    }
    return empty;
  });
  const [sending, setSending] = useState(false);
  const keep = (next: Draft) => {
    setDraft(next);
    try {
      if (Object.keys(next.remarks).length) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch {
      // See above.
    }
  };
  const remarks = ['story', ...partsOf(story)]
    .map((part) => ({ part, text: (draft.remarks[part] ?? '').trim() }))
    .filter((r) => r.text);
  return {
    remarks,
    sending,
    half: draft.half,
    textOf: (part: string) => draft.remarks[part] ?? '',
    write(part: string, text: string) {
      const { [part]: _, ...others } = draft.remarks;
      keep({ version, remarks: text ? { ...others, [part]: text } : others });
    },
    async send(canWait: boolean) {
      if (sending) return;
      setSending(true);
      const steps = stepsFor(story.id, version, remarks, canWait);
      for (let i = draft.half?.kept ?? 0; i < steps.length; i++)
        if (!(await dispatch(steps[i]))) {
          if (i) keep({ ...draft, version, half: { canWait, kept: i } });
          setSending(false);
          return;
        }
      keep(empty);
      setSending(false);
    },
  };
}

/** A remark on one part, right where it was read. */
export function Suggest({ part, answer }: { part: string; answer: AnswerTools }) {
  const [open, setOpen] = useState(false);
  const text = answer.textOf(part);
  const fixed = answer.sending || Boolean(answer.half);
  if (open)
    return (
      <div className="form">
        <label htmlFor={`suggest-${part}`}>What would you change here?</label>
        <textarea
          id={`suggest-${part}`}
          autoFocus
          rows={3}
          maxLength={1900}
          value={text}
          onChange={(e) => answer.write(part, e.target.value)}
        />
        <button className="outline" onClick={() => setOpen(false)}>
          {text.trim() ? 'Done' : 'Close'}
        </button>
      </div>
    );
  return (
    <>
      {text.trim() && (
        <div className="comment">
          <p>{text}</p>
          <p className="note">Your suggestion. It goes with your answer.</p>
        </div>
      )}
      <button className="quiet" disabled={fixed} onClick={() => setOpen(true)}>
        {!text.trim() && <Icon name="plus" />}
        {text.trim() ? 'Change it' : 'Suggest a change'}
      </button>
    </>
  );
}

/** The two answers, below everything there is to read. */
export function Answer({ answer, onSend }: { answer: AnswerTools; onSend: () => void }) {
  const { remarks, sending, half } = answer;
  const send = (canWait: boolean) => {
    onSend();
    void answer.send(canWait);
  };
  const [asking, setAsking] = useState(false);
  const whole = answer.textOf('story');
  const elsewhere = remarks.filter((r) => r.part !== 'story');
  return (
    <div className="panel strong form" id="answer">
      <h2>{remarks.length ? 'Can the story go live as it is?' : 'Your answer'}</h2>
      {!remarks.length && (
        <p>Approve it if it suits this age, harms nobody, shames nobody, and the advice is right as far as your field goes.</p>
      )}
      {elsewhere.length > 0 && (
        <ul className="plain">
          {elsewhere.map(({ part, text }) => (
            <li key={part}>
              <strong>{partName(part)}</strong>
              {typeset(text)}
            </li>
          ))}
        </ul>
      )}
      {(asking || whole) && (
        <>
          <label htmlFor="suggest-story">What would you change?</label>
          <textarea
            id="suggest-story"
            autoFocus={asking}
            rows={3}
            maxLength={1900}
            disabled={sending || Boolean(half)}
            value={whole}
            onChange={(e) => answer.write('story', e.target.value)}
          />
        </>
      )}
      {half && <p className="notice">Your suggestions are saved, but your answer isn’t yet. Try again.</p>}
      {remarks.length ? (
        <>
          {half?.canWait !== false && (
            <button className="outline answer" disabled={sending} onClick={() => send(true)}>
              Yes, approve it
              <span>My suggestions can wait</span>
            </button>
          )}
          {half?.canWait !== true && (
            <button className="outline answer" disabled={sending} onClick={() => send(false)}>
              No, fix this first
              <span>It comes back to me after the change</span>
            </button>
          )}
        </>
      ) : (
        <>
          <button className="main" disabled={sending} onClick={() => send(true)}>
            Approve as it is
            <Icon name="tick" />
          </button>
          {!asking && (
            <button className="outline" disabled={sending} onClick={() => setAsking(true)}>
              Give a suggestion
            </button>
          )}
        </>
      )}
    </div>
  );
}
