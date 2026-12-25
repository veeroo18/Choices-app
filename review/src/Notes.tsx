import { useState } from 'react';
import type { Problem } from '../../src/content/problems';
import { Icon } from '../../src/ui/icons';
import { fieldsOf, partsOf, type Note, type Person } from './rules';
import type { Dispatch } from './server';
import { partName } from './words';

interface Props {
  story: Problem;
  version: number;
  me: Person;
  dispatch: Dispatch;
  onBack: () => void;
  onDecide: () => void;
}

const START = 40;
const EMPTY = { part: '', text: '' };

/** The place for a review, suggestions and corrections once the story has ended. */
export function Notes({ story, version, me, dispatch, onBack, onDecide }: Props) {
  const [review, setReview] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [corrections, setCorrections] = useState([EMPTY]);
  const [saved, setSaved] = useState(false);

  const written = corrections.filter((c) => c.text.trim());
  const notes: Note[] = [
    { kind: 'review' as const, part: 'story', text: review.trim() },
    { kind: 'suggestion' as const, part: 'story', text: suggestion.trim() },
    ...written.map((c) => ({ kind: 'correction' as const, part: c.part, text: c.text.trim() })),
  ].filter((n) => n.text);
  const placeMissing = written.some((c) => !c.part);
  const change = (i: number, to: Partial<typeof EMPTY>) =>
    setCorrections(corrections.map((c, n) => (n === i ? { ...c, ...to } : c)));

  if (saved)
    return (
      <div className="panel strong notes" role="status">
        <h2>Your notes are saved</h2>
        <p>They are with the story now, and on the Feedback page.</p>
        {me.role !== 'admin' && (
          <button className="main" onClick={onDecide}>
            Approve or ask for changes
            <Icon name="right" />
          </button>
        )}
        <button className="outline" onClick={() => setSaved(false)}>
          Write more
        </button>
        <button className="quiet" onClick={onBack}>
          Back to the story
        </button>
      </div>
    );
  return (
    <form
      className="panel strong notes form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!notes.length || placeMissing) return;
        if (!(await dispatch({ type: 'notes', storyId: story.id, version, notes }))) return;
        setReview('');
        setSuggestion('');
        setCorrections([EMPTY]);
        setSaved(true);
      }}
    >
      <h2>What did you think?</h2>
      <p className="note">Fill in what you want to say. You can leave the rest empty.</p>
      <label htmlFor="note-review">Your review of the story</label>
      <textarea id="note-review" rows={3} maxLength={2000} value={review} onChange={(e) => setReview(e.target.value)} />
      <label htmlFor="note-suggestion">Suggestions to make it better</label>
      <textarea id="note-suggestion" rows={3} maxLength={2000} value={suggestion} onChange={(e) => setSuggestion(e.target.value)} />
      {corrections.map((c, i) => (
        <div className="correction" key={i}>
          <label htmlFor={`note-correction-${i}`}>{i ? `Correction ${i + 1}` : 'Something that has to be corrected'}</label>
          <textarea
            id={`note-correction-${i}`}
            rows={2}
            maxLength={2000}
            value={c.text}
            onChange={(e) => change(i, { text: e.target.value })}
          />
          <label htmlFor={`note-place-${i}`}>Where is it?</label>
          <select
            id={`note-place-${i}`}
            required={Boolean(c.text.trim())}
            value={c.part}
            onChange={(e) => change(i, { part: e.target.value })}
          >
            <option value="">Choose the place</option>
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
      {corrections.length < 20 && (
        <button type="button" className="quiet" onClick={() => setCorrections([...corrections, EMPTY])}>
          <Icon name="plus" />
          Add another correction
        </button>
      )}
      <button className="main" disabled={!notes.length}>
        Save my notes
      </button>
      <button type="button" className="outline" onClick={onBack}>
        Back to the story
      </button>
    </form>
  );
}
