import { LANGUAGE_NAMES, LANGUAGE_STARTS, LANGUAGES } from '../content/languages';
import type { Action } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { Footer } from './Nav';
import { useText } from './text';

/** The first page of all, so that everything after it is in words the player knows. */
export function LanguagePage({ dispatch }: { dispatch: (action: Action) => void }) {
  const { strings } = useText();
  return (
    <div className="page">
      <FocusedHeading>{strings.languageAsk}</FocusedHeading>
      {LANGUAGES.map((l) => (
        <button key={l} className="panel language-start" lang={l} data-in onClick={() => dispatch({ type: 'setLanguage', language: l })}>
          <span>
            <strong>{LANGUAGE_NAMES[l]}</strong>
            <span>{LANGUAGE_STARTS[l]}</span>
          </span>
          <Icon name="right" />
        </button>
      ))}
      <Footer />
    </div>
  );
}
