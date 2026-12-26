import { useState } from 'react';
import type { Problem } from '../../src/content/problems';
import { Icon } from '../../src/ui/icons';
import { fieldsOf, partsOf, type Action } from './rules';
import type { Dispatch } from './server';
import { partName } from './words';

const START = 40;
const EMPTY = { part: 'story', text: '' };
type Remark = typeof EMPTY;

/**
 * The steps for the record. A suggestion that can wait comes with an approval. One that can't wait
 * asks for changes, and the first remark on the whole story goes with that.
 */
export function stepsFor(storyId: string, version: number, remarks: Remark[], canWait: boolean): Action[] {
  if (canWait)
    return [
      { type: 'notes', storyId, version, notes: remarks.map((r) => ({ kind: 'suggestion', ...r })) },
      { type: 'review', storyId, version, verdict: 'approve' },
    ];
  const main = remarks.find((r) => r.part === 'story') ?? remarks[0];
  const comment = main.part === 'story' ? main.text : `${partName(main.part)}: ${main.text}`;
  return [
    ...remarks.filter((r) => r !== main).map((r): Action => ({ type: 'comment', storyId, ...r, must: true })),
    { type: 'review', storyId, version, verdict: 'changes', comment },
  ];
}

interface Props {
  story: Problem;
  version: number;
  dispatch: Dispatch;
  onBack: () => void;
}

/** What a reviewer would change, and whether the story has to wait for it. */
export function Suggest({ story, version, dispatch, onBack }: Props) {
  const [remarks, setRemarks] = useState([EMPTY]);
  const [canWait, setCanWait] = useState<boolean>();
  const [sending, setSending] = useState(false);
  const [kept, setKept] = useState(0);
  const written = remarks.map((r) => ({ ...r, text: r.text.trim() })).filter((r) => r.text);
  const change = (i: number, to: Partial<Remark>) => setRemarks(remarks.map((r, n) => (n === i ? { ...r, ...to } : r)));

  const send = async () => {
    setSending(true);
    // After a failure the next try goes on where this one stopped, so nothing is saved twice.
    const steps = stepsFor(story.id, version, written, canWait!);
    for (let i = kept; i < steps.length; i++) {
      if (!(await dispatch(steps[i]))) {
        setKept(i);
        setSending(false);
        return;
      }
    }
  };
  return (
    <form
      className="form suggest"
      onSubmit={(e) => {
        e.preventDefault();
        if (written.length && canWait !== undefined && !sending) void send();
      }}
    >
      <fieldset disabled={sending || kept > 0}>
        {remarks.map((r, i) => (
          <div className="correction" key={i}>
            <label htmlFor={`suggest-${i}`}>{i ? 'And what else?' : 'What would you change?'}</label>
            <textarea
              id={`suggest-${i}`}
              ref={(box) => {
                if (box && !box.dataset.met) {
                  box.dataset.met = 'yes';
                  box.focus({ preventScroll: i === 0 });
                }
              }}
              rows={3}
              maxLength={1900}
              value={r.text}
              onChange={(e) => change(i, { text: e.target.value })}
            />
            <label htmlFor={`suggest-place-${i}`}>Where is it?</label>
            <select id={`suggest-place-${i}`} value={r.part} onChange={(e) => change(i, { part: e.target.value })}>
              <option value="story">The whole story</option>
              {partsOf(story).map((part) => {
                const text = fieldsOf(story, part)[0].value;
                return (
                  <option key={part} value={part}>
                    {partName(part)}: {text.length > START ? `${text.slice(0, START).trimEnd()}…` : text}
                  </option>
                );
              })}
            </select>
          </div>
        ))}
        {remarks.length < 20 && (
          <button type="button" className="quiet" onClick={() => setRemarks([...remarks, EMPTY])}>
            <Icon name="plus" />
            Add another
          </button>
        )}
        <fieldset className="can-wait">
          <legend>Can the story go live as it is?</legend>
          <label className="tick">
            <input id="can-wait-yes" type="radio" name="can-wait" checked={canWait === true} onChange={() => setCanWait(true)} />
            <span>
              Yes
              <span className="note">I approve it. This is an idea for later.</span>
            </span>
          </label>
          <label className="tick">
            <input id="can-wait-no" type="radio" name="can-wait" checked={canWait === false} onChange={() => setCanWait(false)} />
            <span>
              No, fix this first
              <span className="note">It comes back to me when the text has changed.</span>
            </span>
          </label>
        </fieldset>
      </fieldset>
      {kept > 0 && <p className="notice">Your suggestion is saved, but your answer isn’t yet. Try again.</p>}
      <button className="main" disabled={!written.length || canWait === undefined || sending}>
        {canWait ? 'Approve and send' : 'Send'}
      </button>
      <button type="button" className="outline" onClick={onBack} disabled={sending}>
        Go back
      </button>
    </form>
  );
}
