import { useState, type FormEvent } from 'react';
import { FocusedHeading } from './FocusedHeading';
import { useText } from './text';

const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1));
const newSum = () => ({ a: between(13, 19), b: between(6, 9) });

/** Asked when a device moves from an age under 18 to an adult one. Nothing typed here is kept. */
export function GrownUp({ onPass, onBack }: { onPass: () => void; onBack: () => void }) {
  const { strings } = useText();
  const [sum, setSum] = useState(newSum);
  const [answer, setAnswer] = useState('');
  const [missed, setMissed] = useState(false);
  const check = (event: FormEvent) => {
    event.preventDefault();
    if (Number(answer) === sum.a * sum.b) return onPass();
    setSum(newSum());
    setAnswer('');
    setMissed(true);
  };
  return (
    <form className="page" onSubmit={check}>
      <FocusedHeading>{strings.grownUpTitle}</FocusedHeading>
      <p>{strings.grownUpNote}</p>
      <label className="panel field sum">
        <strong>{strings.grownUpSum(sum.a, sum.b)}</strong>
        <input
          value={answer}
          onChange={(event) => setAnswer(event.target.value.replace(/\D/g, ''))}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
        />
      </label>
      <p role="status">{missed && strings.grownUpMissed}</p>
      <div className="bottom">
        <button className="main" disabled={!answer}>
          {strings.next}
        </button>
        <button type="button" className="quiet" onClick={onBack}>
          {strings.back}
        </button>
      </div>
    </form>
  );
}
