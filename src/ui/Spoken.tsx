import { Fragment } from 'react';
import { useSpokenSentence } from './speech';
import { sentencesOf } from './voices';

/** Text in sentences. The one that is read aloud is marked, so that a slow reader can follow the voice. */
export function Spoken({ text }: { text: string }) {
  const now = useSpokenSentence();
  return (
    <>
      {sentencesOf(text).map((sentence, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="sentence" data-now={sentence === now || undefined}>
            {sentence}
          </span>
        </Fragment>
      ))}
    </>
  );
}
