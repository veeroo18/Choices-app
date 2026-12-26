import { useState, type FormEvent } from 'react';
import type { AgeSet, Problem } from '../content/problems';
import { versionOf } from '../content/translations';
import { needsParent } from '../game/progress';
import { tellButton } from '../sharing/companies';
import { KINDS, NOTE_LENGTH, sendFeedback, type Kind } from '../sharing/feedback';
import { useText } from './text';

const focus = (element: HTMLElement | null) => element?.focus();

/**
 * What a player thinks of the story that just ended. Adults send it to the review site. For the ages
 * under 18 the app sends nothing: they share it from their own phone, with a parent.
 */
export function StoryFeedback({ age, problem }: { age: AgeSet; problem: Problem }) {
  const { strings, language } = useText();
  const [stage, setStage] = useState<'closed' | 'open' | 'sending' | 'failed' | 'sent'>('closed');
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [note, setNote] = useState('');
  const child = needsParent(age);

  if (stage === 'closed')
    return (
      <button className="quiet feedback-link" onClick={() => setStage('open')}>
        {strings.feedbackLink}
      </button>
    );
  if (stage === 'sent')
    return (
      <p className="panel feedback" tabIndex={-1} ref={focus}>
        {strings.feedbackSent}
      </p>
    );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (child) {
      const text = [strings.feedbackOn(problem.title), ...kinds.map((k) => strings.feedbackKinds[k]), note.trim()].filter(Boolean).join('\n');
      // Closing the list of apps without picking one is not a fault.
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      return;
    }
    setStage('sending');
    const sent = await sendFeedback({ age, story: problem.id, version: versionOf(problem), language, kinds, note: note.trim() });
    if (sent) tellButton('send_feedback');
    setStage(sent ? 'sent' : 'failed');
  };
  return (
    <form className="panel feedback" onSubmit={submit}>
      <h2 tabIndex={-1} ref={focus} id="feedback-title">
        {strings.feedbackTitle}
      </h2>
      <div className="feedback-kinds" role="group" aria-labelledby="feedback-title">
        {KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className="outline answer"
            aria-pressed={kinds.includes(kind)}
            onClick={() => setKinds(KINDS.filter((k) => (k === kind ? !kinds.includes(k) : kinds.includes(k))))}
          >
            {strings.feedbackKinds[kind]}
          </button>
        ))}
      </div>
      <label className="field">
        <strong>{strings.feedbackNote}</strong>
        <textarea
          rows={3}
          value={note}
          maxLength={NOTE_LENGTH}
          aria-describedby="feedback-names"
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <p className="small" id="feedback-names">
        {strings.feedbackNoNames}
      </p>
      <p className="small">{child ? strings.feedbackChild : strings.feedbackAdult}</p>
      {stage === 'failed' && <p role="alert">{strings.feedbackFailed}</p>}
      <button className="outline" disabled={stage === 'sending' || (!kinds.length && !note.trim())}>
        {child ? strings.feedbackShare : strings.feedbackSend}
      </button>
    </form>
  );
}
